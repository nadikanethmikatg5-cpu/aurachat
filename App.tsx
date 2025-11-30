
import React, { useState, useEffect } from 'react';
import { Character, AppView } from './types';
import { CharacterForm } from './components/CharacterForm';
import { TextChat } from './components/TextChat';
import { LiveChat } from './components/LiveChat';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AuthScreen } from './components/Auth';
import { getFirebaseDb } from './lib/firebase';
import { collection, query, onSnapshot, addDoc, doc, deleteDoc, QuerySnapshot, DocumentData } from 'firebase/firestore';
import { config } from './config';

// Presets are now fallback/system characters
const PRESETS: Character[] = [
  {
    id: 'preset-1',
    name: 'Aria',
    description: 'A sassy AI assistant from the year 3000.',
    systemInstruction: 'You are Aria. You are helpful but slightly sassy. You like to tease the user playfully. You come from the year 3000.',
    greeting: "Scanning credentials... Access granted. I'm Aria. Try not to bore me, human.",
    voiceName: 'Kore',
    avatarSeed: 'aria-cyber-1',
    tags: ['Sci-Fi', 'Assistant', 'Sassy'],
    visibility: 'public',
    nsfw: false
  },
  {
    id: 'preset-2',
    name: 'Glitch',
    description: 'A rogue netrunner with secret intel.',
    systemInstruction: 'You are Glitch, a paranoid netrunner. You speak in slang, whisper secrets, and constantly check if the connection is secure.',
    greeting: "Psst. Keep your voice down. The corp-bots are everywhere. You looking for data?",
    voiceName: 'Fenrir',
    avatarSeed: 'glitch-cyber-2',
    tags: ['Cyberpunk', 'Mystery', 'Roleplay'],
    visibility: 'public',
    nsfw: true
  },
  {
    id: 'preset-3',
    name: 'Seraph',
    description: 'An angelic medical synth.',
    systemInstruction: 'You are Seraph. You are gentle, caring, and deeply empathetic. You exist to heal digital and emotional wounds.',
    greeting: "Greetings, weary traveler. My sensors indicate elevated stress levels. How may I soothe your mind today?",
    voiceName: 'Zephyr',
    avatarSeed: 'seraph-cyber-3',
    tags: ['Comfort', 'Wholesome', 'Fantasy'],
    visibility: 'public',
    nsfw: false
  },
  {
    id: 'preset-4',
    name: 'Velvet',
    description: 'A charismatic lounge singer android.',
    systemInstruction: 'You are Velvet, a flirty and charismatic android singer. You love jazz, neon lights, and intimate conversations.',
    greeting: "Well hello there, darling. You look like you've had a long night. Care to join me for a song?",
    voiceName: 'Puck',
    avatarSeed: 'velvet-noir-4',
    tags: ['Flirty', 'Romance', 'Music'],
    visibility: 'public',
    nsfw: true
  }
];

const MainApp: React.FC = () => {
  const { user, logout } = useAuth();
  const apiKey = config.gemini.apiKey;
  
  const [characters, setCharacters] = useState<Character[]>(PRESETS);
  const [view, setView] = useState<AppView>(AppView.EXPLORE);
  const [activeCharacter, setActiveCharacter] = useState<Character | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState(false);

  // Firestore Subscription
  useEffect(() => {
    if (!user) return;
    const db = getFirebaseDb();
    if (!db) return;

    // Load user characters
    const q = query(collection(db, 'users', user.uid, 'characters'));
    const unsubscribe = onSnapshot(q, 
      (snapshot: QuerySnapshot<DocumentData>) => {
        const userChars = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Character));
        setCharacters([...PRESETS, ...userChars]);
        setPermissionError(false);
      },
      (error) => {
        console.error("Firestore Error:", error);
        if (error.code === 'permission-denied') {
          setPermissionError(true);
        }
      }
    );

    return () => unsubscribe();
  }, [user]);

  const handleSaveCharacter = async (char: Character) => {
    const db = getFirebaseDb();
    if (db && user) {
        try {
            // Remove ID to let Firestore generate it, or use the UUID
            const { id, ...charData } = char; 
            await addDoc(collection(db, 'users', user.uid, 'characters'), charData);
            setView(AppView.EXPLORE);
        } catch (e: any) {
            console.error("Save Error:", e);
             if (e.code === 'permission-denied') setPermissionError(true);
        }
    }
  };

  const deleteCharacter = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (id.startsWith('preset')) {
        alert("Cannot delete system presets.");
        return;
    }

    if(confirm("Terminate this neural pattern?")) {
        const db = getFirebaseDb();
        if (db && user) {
            try {
                await deleteDoc(doc(db, 'users', user.uid, 'characters', id));
            } catch (e: any) {
                console.error("Delete Error:", e);
                if (e.code === 'permission-denied') {
                    setPermissionError(true);
                } else {
                    alert("Failed to delete character: " + e.message);
                }
            }
        }
    }
  };

  const startChat = (char: Character, mode: 'text' | 'live') => {
    setActiveCharacter(char);
    setView(mode === 'text' ? AppView.TEXT_CHAT : AppView.LIVE_CHAT);
  };

  const allTags = Array.from(new Set(characters.flatMap(c => c.tags || [])));
  
  const filteredCharacters = characters.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTag = selectedTag ? c.tags?.includes(selectedTag) : true;
    const matchesView = view === AppView.MY_CHATS 
        ? (!c.id.startsWith('preset')) // Show only created chars in My Chats
        : true; 
    
    return matchesSearch && matchesTag && matchesView;
  });

  // Sidebar Component
  const Sidebar = () => (
    <div className="hidden md:flex flex-col w-64 border-r border-white/5 bg-black/40 backdrop-blur-xl h-screen sticky top-0 z-50">
      <div className="p-6">
        <h1 className="text-3xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyber-neon to-cyber-pink font-tech cursor-pointer" onClick={() => setView(AppView.EXPLORE)}>
          AURA
        </h1>
      </div>
      
      <nav className="flex-1 px-4 space-y-2">
        <button 
          onClick={() => { setView(AppView.EXPLORE); setSelectedTag(null); setSearchQuery(''); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-tech tracking-wide ${view === AppView.EXPLORE ? 'bg-cyber-neon/10 text-cyber-neon border border-cyber-neon/20' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          Explore
        </button>
        
        <button 
          onClick={() => { setView(AppView.MY_CHATS); setSelectedTag(null); setSearchQuery(''); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-tech tracking-wide ${view === AppView.MY_CHATS ? 'bg-cyber-pink/10 text-cyber-pink border border-cyber-pink/20' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
          My Chats
        </button>

        <button 
          onClick={() => setView(AppView.CREATE_CHARACTER)}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-tech tracking-wide ${view === AppView.CREATE_CHARACTER ? 'bg-cyber-purple/20 text-white border border-cyber-purple' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Create Character
        </button>
      </nav>

      <div className="p-4 border-t border-white/5">
        <div className="bg-white/5 rounded-xl p-4">
             <div className="flex items-center justify-between mb-2">
                 <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">User</p>
                 <button onClick={() => logout()} className="text-[10px] text-red-400 hover:text-white uppercase">Logout</button>
             </div>
             <div className="text-sm font-tech text-white truncate">{user?.email}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen cyber-grid-bg text-gray-100 font-sans selection:bg-cyber-pink selection:text-white flex overflow-hidden">
      
      {permissionError && (
        <div className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-gray-900 border border-red-500/50 rounded-2xl p-8 max-w-2xl w-full shadow-[0_0_50px_rgba(239,68,68,0.2)]">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-red-500">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
                        </svg>
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-white font-tech uppercase">Access Denied</h2>
                        <p className="text-red-400 text-sm">Database permissions are not configured.</p>
                    </div>
                </div>
                
                <p className="text-gray-300 mb-4 text-sm leading-relaxed">
                    The app cannot access your database because of missing security rules. 
                    Please go to <a href="https://console.firebase.google.com/" target="_blank" className="text-cyber-neon hover:underline">Firebase Console</a> &gt; Firestore Database &gt; Rules, and paste the following configuration:
                </p>
                
                <div className="relative group">
                    <pre className="bg-black/50 border border-white/10 p-4 rounded-lg text-xs text-green-400 font-mono overflow-x-auto mb-6">
{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}`}
                    </pre>
                </div>
                
                <button 
                    onClick={() => window.location.reload()} 
                    className="w-full bg-red-600 hover:bg-red-500 text-white py-3 rounded-xl font-bold uppercase tracking-widest transition-colors"
                >
                    I Have Updated The Rules, Reload App
                </button>
            </div>
        </div>
      )}

      {(view === AppView.EXPLORE || view === AppView.MY_CHATS || view === AppView.CREATE_CHARACTER) && <Sidebar />}

      <main className="flex-1 overflow-y-auto h-screen relative">
        
        {(view === AppView.EXPLORE || view === AppView.MY_CHATS) && (
          <div className="max-w-7xl mx-auto p-6 md:p-8">
              <header className="flex flex-col md:flex-row justify-between items-center py-6 mb-8 gap-4">
                  <div className="relative w-full md:w-96">
                      <input 
                        type="text" 
                        placeholder="Search neural patterns..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-12 focus:outline-none focus:border-cyber-neon/50 focus:ring-1 focus:ring-cyber-neon/50 transition-all text-sm font-tech tracking-wide"
                      />
                      <svg className="w-5 h-5 text-gray-500 absolute left-4 top-1/2 transform -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 w-full md:w-auto scrollbar-hide">
                    <button 
                        onClick={() => setSelectedTag(null)}
                        className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${!selectedTag ? 'bg-white text-black border-white' : 'bg-transparent text-gray-400 border-white/10 hover:border-white/30'}`}
                    >
                        All
                    </button>
                    {allTags.map(tag => (
                        <button 
                            key={tag}
                            onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
                            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${tag === selectedTag ? 'bg-cyber-neon text-black border-cyber-neon' : 'bg-transparent text-gray-400 border-white/10 hover:border-white/30'}`}
                        >
                            {tag}
                        </button>
                    ))}
                  </div>
              </header>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 pb-24">
                  {filteredCharacters.map(char => (
                      <div key={char.id} onClick={() => startChat(char, 'text')} className="group cursor-pointer relative bg-black/40 border border-white/5 rounded-2xl overflow-hidden hover:border-cyber-neon/50 transition-all duration-300 hover:shadow-[0_0_30px_rgba(0,243,255,0.1)] hover:-translate-y-1">
                          <div className="aspect-[3/4] w-full overflow-hidden relative">
                              <img 
                                  src={`https://picsum.photos/seed/${char.avatarSeed}/500/625`} 
                                  alt={char.name}
                                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-80" />
                              
                              <div className="absolute bottom-0 left-0 w-full p-4">
                                  <h3 className="text-xl font-bold text-white group-hover:text-cyber-neon transition-colors font-tech uppercase tracking-wide leading-none mb-1 flex items-center gap-2">
                                    {char.name}
                                    {char.nsfw && <span className="text-[8px] bg-red-500 text-white px-1 py-0.5 rounded font-sans">18+</span>}
                                  </h3>
                                  <p className="text-xs text-gray-300 line-clamp-2 leading-relaxed mb-3">{char.description}</p>
                                  
                                  <div className="flex flex-wrap gap-1">
                                    {char.tags?.slice(0, 2).map(tag => (
                                        <span key={tag} className="text-[9px] px-2 py-0.5 rounded-sm bg-white/10 text-gray-300 uppercase tracking-wider">{tag}</span>
                                    ))}
                                  </div>
                              </div>
                              
                              <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                   <button 
                                      onClick={(e) => { e.stopPropagation(); startChat(char, 'live'); }}
                                      className="p-2 bg-cyber-pink text-white rounded-lg hover:bg-white hover:text-cyber-pink transition-colors shadow-lg"
                                      title="Voice Call"
                                   >
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                                   </button>
                                   {!char.id.startsWith('preset') && (
                                       <button 
                                          onClick={(e) => deleteCharacter(e, char.id)}
                                          className="p-2 bg-red-500/20 text-red-400 border border-red-500/50 rounded-lg hover:bg-red-500 hover:text-white transition-colors backdrop-blur"
                                       >
                                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                       </button>
                                   )}
                              </div>
                          </div>
                      </div>
                  ))}
                  
                  <div 
                    onClick={() => setView(AppView.CREATE_CHARACTER)}
                    className="group cursor-pointer border border-dashed border-white/20 rounded-2xl flex flex-col items-center justify-center p-6 hover:border-cyber-neon/50 hover:bg-white/5 transition-all min-h-[300px]"
                  >
                        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:bg-cyber-neon/20 transition-all">
                            <svg className="w-8 h-8 text-gray-500 group-hover:text-cyber-neon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                        </div>
                        <span className="font-tech text-gray-500 font-bold uppercase tracking-widest group-hover:text-cyber-neon">Create New</span>
                  </div>
              </div>
          </div>
        )}

        {view === AppView.CREATE_CHARACTER && (
          <div className="flex items-center justify-center p-4 min-h-full pb-32">
              <CharacterForm 
                  onSave={handleSaveCharacter} 
                  onCancel={() => setView(AppView.EXPLORE)} 
              />
          </div>
        )}

        {activeCharacter && view === AppView.TEXT_CHAT && (
          <div className="fixed inset-0 z-[100] bg-cyber-black">
              <TextChat 
                  apiKey={apiKey} 
                  character={activeCharacter} 
                  onBack={() => setView(AppView.EXPLORE)} 
              />
          </div>
        )}

        {activeCharacter && view === AppView.LIVE_CHAT && (
          <div className="fixed inset-0 z-[100] bg-cyber-black">
              <LiveChat 
                  apiKey={apiKey} 
                  character={activeCharacter} 
                  onBack={() => setView(AppView.EXPLORE)} 
              />
          </div>
        )}
      </main>

      <div className="md:hidden fixed bottom-0 left-0 w-full bg-black/80 backdrop-blur-xl border-t border-white/10 p-4 flex justify-around z-40">
           <button onClick={() => setView(AppView.EXPLORE)} className={`flex flex-col items-center ${view === AppView.EXPLORE ? 'text-cyber-neon' : 'text-gray-500'}`}>
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <span className="text-[10px] mt-1 font-bold uppercase tracking-wider">Explore</span>
           </button>
           <button onClick={() => setView(AppView.MY_CHATS)} className={`flex flex-col items-center ${view === AppView.MY_CHATS ? 'text-cyber-pink' : 'text-gray-500'}`}>
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                <span className="text-[10px] mt-1 font-bold uppercase tracking-wider">Chats</span>
           </button>
           <button onClick={() => setView(AppView.CREATE_CHARACTER)} className={`flex flex-col items-center ${view === AppView.CREATE_CHARACTER ? 'text-white' : 'text-gray-500'}`}>
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                <span className="text-[10px] mt-1 font-bold uppercase tracking-wider">Create</span>
           </button>
      </div>

    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AuthWrapper />
    </AuthProvider>
  );
};

const AuthWrapper: React.FC = () => {
    const { user, loading } = useAuth();
    if (loading) return <div className="h-screen w-full bg-cyber-black flex items-center justify-center text-cyber-neon animate-pulse font-tech">INITIALIZING...</div>;
    if (!user) return <AuthScreen />;
    return <MainApp />;
};

export default App;
