import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebaseapp';
import { 
  getFirestore, collection, doc, setDoc, onSnapshot, 
  query, deleteDoc, updateDoc, arrayUnion, arrayRemove 
} from 'firebasefirestore';
import { 
  getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken 
} from 'firebaseauth';
import { 
  Plus, Tag, Clock, Folder, Trash2, X, LayoutGrid, 
  List, Inbox, Check, ChevronRight, Wand2, Sparkles, Loader2
} from 'lucide-react';

 --- FIREBASE CONFIGURATION ---
const firebaseConfig = typeof __firebase_config !== 'undefined' 
   JSON.parse(__firebase_config) 
   {
      apiKey ,
      authDomain diario-tematico.firebaseapp.com,
      projectId diario-tematico,
      storageBucket diario-tematico.appspot.com,
      messagingSenderId 123456789,
      appId 1123456789webabcdef
    };

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined'  __app_id  'mi-diario-personal';
const apiKey = ; 

const App = () = {
  const [user, setUser] = useState(null);
  const [notes, setNotes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('Todas');
  const [viewMode, setViewMode] = useState('list');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [moveNoteData, setMoveNoteData] = useState(null); 
  const [selectedNote, setSelectedNote] = useState(null);
  const [newNote, setNewNote] = useState({ content '', category '', attachments [] });
  const [showCategorySelector, setShowCategorySelector] = useState(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

   AUTHENTICATION
  useEffect(() = {
    const initAuth = async () = {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) { console.error(Auth error, err); }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) = {
      setUser(currentUser);
      if (currentUser) setLoading(false);
    });
    return () = unsubscribe();
  }, []);

   DATA LOADING
  useEffect(() = {
    if (!user) return;
    const notesQuery = collection(db, 'artifacts', appId, 'users', user.uid, 'notes');
    const unsubNotes = onSnapshot(notesQuery, (snapshot) = {
      const notesList = snapshot.docs.map(doc = ({ id doc.id, ...doc.data() }));
      setNotes(notesList.sort((a, b) = b.createdAt - a.createdAt));
    }, (error) = console.error(Notes error, error));

    const catsDoc = doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'categories');
    const unsubCats = onSnapshot(catsDoc, (docSnap) = {
      if (docSnap.exists()) setCategories(docSnap.data().list  []);
      else setDoc(catsDoc, { list ['Trabajo', 'Personal', 'Ideas'] });
    });
    return () = { unsubNotes(); unsubCats(); };
  }, [user]);

   AI FUNCTIONS
  const callGemini = async (prompt, systemPrompt = Asistente de diario.) = {
    setIsAiLoading(true);
    let retries = 0;
    const delays = [1000, 2000, 4000, 8000, 16000];
    while (retries  5) {
      try {
        const response = await fetch(`httpsgenerativelanguage.googleapis.comv1betamodelsgemini-2.5-flash-preview-09-2025generateContentkey=${apiKey}`, {
          method 'POST',
          headers { 'Content-Type' 'applicationjson' },
          body JSON.stringify({
            contents [{ parts [{ text prompt }] }],
            systemInstruction { parts [{ text systemPrompt }] }
          })
        });
        const data = await response.json();
        setIsAiLoading(false);
        return data.candidates.[0].content.parts.[0].text;
      } catch (err) {
        retries++;
        await new Promise(res = setTimeout(res, delays[retries-1]));
      }
    }
    setIsAiLoading(false);
    return null;
  };

  const handleAiSummarize = async () = {
    if (activeTab === 'Todas') return;
    const themeNotes = notes.filter(n = n.category === activeTab).map(n = n.content).join(n- );
    const summary = await callGemini(`Resume brevemente estas notas ${themeNotes}`, Eres un sintetizador amigable.);
    if (summary) setAiResult(summary);
  };

  const handleAiComplete = async () = {
    if (!newNote.content) return;
    const completion = await callGemini(`Continúa escribiendo de forma creativa ${newNote.content}`, Compañero creativo.);
    if (completion) setNewNote(prev = ({ ...prev, content prev.content + nn + completion }));
  };

   CRUD ACTIONS
  const handleSaveNote = async (forceCategory = null) = {
    if (!newNote.content.trim()  !user) return;
    const finalCategory = forceCategory  newNote.category  'FLOTANTE';
    try {
      const noteRef = doc(collection(db, 'artifacts', appId, 'users', user.uid, 'notes'));
      await setDoc(noteRef, {
        content newNote.content,
        category finalCategory,
        timestamp new Date().toLocaleDateString('es-ES', { day '2-digit', month '2-digit' }),
        createdAt Date.now()
      });
      setNewNote({ content '', category '' });
      setIsModalOpen(false);
      setShowCategorySelector(false);
      setIsCreatingCategory(false);
      setNewCategoryName('');
    } catch (err) { console.error(Save error, err); }
  };

  const handleCreateAndSave = async () = {
    if (!newCategoryName.trim()  !user) return;
    const catsDoc = doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'categories');
    await updateDoc(catsDoc, { list arrayUnion(newCategoryName.trim()) });
    handleSaveNote(newCategoryName.trim());
  };

  const deleteCategory = async (e, catToDelete) = {
    e.stopPropagation();
    if (!user) return;
    const catsDoc = doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'categories');
    await updateDoc(catsDoc, { list arrayRemove(catToDelete) });
    if (activeTab === catToDelete) setActiveTab('Todas');
  };

  const handleMoveNote = async (newCategory) = {
    if (!user  !moveNoteData) return;
    await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'notes', moveNoteData.noteId), { category newCategory });
    setMoveNoteData(null);
  };

  const deleteNote = async (id, e) = {
    e.stopPropagation();
    if (!user) return;
    await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'notes', id));
  };

  const openMoveModal = (e, note) = {
    e.stopPropagation();
    setMoveNoteData({ noteId note.id, currentCat note.category });
  };

  const getNoteCount = (cat) = notes.filter(n = n.category === cat).length;
  const filteredNotes = activeTab === 'Todas'  notes  notes.filter(n = n.category === activeTab);

  if (loading) return (
    div className=min-h-screen flex flex-col items-center justify-center bg-slate-50 text-indigo-600
      Loader2 className=animate-spin mb-4 size={32} 
      p className=font-medium text-smSincronizando...p
    div
  );

  return (
    div className=min-h-screen bg-slate-50 text-slate-900 font-sans pb-20
      header className=bg-white border-b sticky top-0 z-30 p-3
        div className=max-w-2xl mx-auto flex justify-between items-center
          div className=flex flex-col
            h1 className=text-lg font-bold text-indigo-600 tracking-tightDiarioh1
            span className=text-[9px] text-slate-400 font-bold uppercase tracking-widest leading-noneSincronizadospan
          div
          div className=flex items-center gap-2
            div className=flex bg-slate-100 p-1 rounded-lg
              button onClick={() = setViewMode('list')} className={`p-1 rounded-md ${viewMode === 'list'  'bg-white shadow-sm text-indigo-600'  'text-slate-500'}`}List size={16} button
              button onClick={() = setViewMode('dashboard')} className={`p-1 rounded-md ${viewMode === 'dashboard'  'bg-white shadow-sm text-indigo-600'  'text-slate-500'}`}LayoutGrid size={16} button
            div
            button onClick={() = setIsModalOpen(true)} className=bg-indigo-600 text-white p-2 rounded-full shadow-lg activescale-95 transition-allPlus size={20} button
          div
        div
      header

      main className=max-w-2xl mx-auto p-2
        {viewMode === 'list'  (
          
            div className=flex gap-1.5 overflow-x-auto pb-3 no-scrollbar px-1
              {['Todas', 'FLOTANTE', ...categories].map(cat = (
                button 
                  key={cat} 
                  onClick={() = { setActiveTab(cat); setAiResult(null); }} 
                  className={`px-3 py-1 rounded-full whitespace-nowrap text-[11px] font-bold transition-all border ${activeTab === cat  'bg-indigo-600 border-indigo-600 text-white shadow-sm'  'bg-white text-slate-500 border-slate-200'}`}
                
                  {cat} {getNoteCount(cat)  0 && span className=ml-1 opacity-50{getNoteCount(cat)}span}
                button
              ))}
            div

            {activeTab !== 'Todas' && getNoteCount(activeTab)  1 && (
              div className=mb-2 p-2 bg-indigo-50 border border-indigo-100 rounded-lg animate-in fade-in
                {aiResult  (
                  div className=relative
                    button onClick={() = setAiResult(null)} className=absolute -top-1 -right-1 p-1X size={12} button
                    p className=text-[11px] text-indigo-900 leading-tight italic line-clamp-2 pr-4{aiResult}p
                  div
                )  (
                  button onClick={handleAiSummarize} disabled={isAiLoading} className=w-full flex items-center justify-center gap-2 text-indigo-600 font-bold text-[10px] uppercase tracking-wider py-1
                    {isAiLoading  Loader2 className=animate-spin size={12}   Sparkles size={12} } Resumen IA
                  button
                )}
              div
            )}

            div className=space-y-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200 shadow-sm
              {filteredNotes.length === 0  (
                div className=bg-white py-12 text-center text-slate-300 text-smVacíodiv
              )  (
                filteredNotes.map(note = (
                  div 
                    key={note.id} 
                    onClick={() = setSelectedNote(note)}
                    className=bg-white px-3 py-2.5 hoverbg-slate-50 transition-colors cursor-pointer group flex items-start gap-2
                  
                    div className=flex-1 min-w-0
                      div className=flex flex-wrap items-baseline gap-x-2 leading-none mb-0.5
                        span className=text-[10px] font-black text-indigo-600 uppercase tracking-tighter shrink-0
                          {note.category}
                        span
                        span className=text-slate-300 text-[10px] shrink-0 font-medium
                          {note.timestamp}
                        span
                        div className=flex-1 min-w-0
                           p className=text-slate-700 text-sm leading-tight line-clamp-2 overflow-hidden text-ellipsis
                             {note.content}
                           p
                        div
                        div className=flex gap-1 opacity-0 group-hoveropacity-100 transition-opacity ml-auto pl-2
                          button onClick={(e) = openMoveModal(e, note)} className=p-1 text-slate-300 hovertext-indigo-600Tag size={13} button
                          button onClick={(e) = deleteNote(note.id, e)} className=p-1 text-slate-300 hovertext-red-500Trash2 size={13} button
                        div
                      div
                    div
                  div
                ))
              )}
            div
          
        )  (
          div className=grid grid-cols-2 gap-2 p-1
            {['FLOTANTE', ...categories].map(cat = (
              div key={cat} onClick={() = { setActiveTab(cat); setViewMode('list'); }} className=bg-white p-3 rounded-xl border border-slate-100 shadow-sm hoverborder-indigo-200 transition-all cursor-pointer group
                div className=bg-indigo-50 w-8 h-8 rounded-lg text-indigo-600 flex items-center justify-center mb-2
                  {cat === 'FLOTANTE'  Inbox size={16}   Folder size={16} }
                div
                h3 className=font-bold text-xs text-slate-800 truncate{cat}h3
                p className=text-[9px] text-slate-400 font-bold uppercase{getNoteCount(cat)} notasp
              div
            ))}
          div
        )}
      main

      { READING MODAL }
      {selectedNote && (
        div className=fixed inset-0 bg-slate-90060 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in duration-150
           div className=bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]
              div className=px-5 py-4 border-b flex justify-between items-center
                div className=flex flex-col
                   span className=text-[10px] font-black text-indigo-600 uppercase tracking-widest{selectedNote.category}span
                   span className=text-[10px] text-slate-400 font-medium{selectedNote.timestamp}span
                div
                button onClick={() = setSelectedNote(null)} className=p-1.5 bg-slate-100 text-slate-400 rounded-fullX size={18}button
              div
              div className=p-6 overflow-y-auto
                 p className=text-slate-700 text-base leading-relaxed whitespace-pre-wrap{selectedNote.content}p
              div
              div className=p-3 bg-slate-50 border-t flex justify-end gap-2
                 button onClick={(e) = { openMoveModal(e, selectedNote); setSelectedNote(null); }} className=px-3 py-1.5 text-[11px] font-bold text-slate-600 bg-white border rounded-lgMoverbutton
                 button onClick={(e) = { deleteNote(selectedNote.id, e); setSelectedNote(null); }} className=px-3 py-1.5 text-[11px] font-bold text-red-600 bg-red-50 rounded-lgBorrarbutton
              div
           div
        div
      )}

      { NEW NOTE  MOVE MODAL WITH CATEGORY MANAGEMENT }
      {(isModalOpen  moveNoteData) && (
        div className=fixed inset-0 bg-slate-90060 backdrop-blur-sm z-50 flex items-end smitems-center justify-center p-0 smp-4 animate-in fade-in
          div className=bg-white w-full max-w-lg rounded-t-2xl smrounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]
            div className=p-4 border-b flex justify-between items-center bg-white sticky top-0 z-10
              h2 className=font-bold text-sm text-slate-800
                {moveNoteData  'Cambiar Tema'  'Nueva Nota'}
              h2
              div className=flex gap-2
                {!moveNoteData && (
                  button onClick={handleAiComplete} disabled={!newNote.content  isAiLoading} className=bg-indigo-50 text-indigo-600 p-1.5 rounded-full hoverbg-indigo-100 disabledopacity-30
                    {isAiLoading  Loader2 size={16} className=animate-spin   Wand2 size={16} }
                  button
                )}
                button onClick={() = { setIsModalOpen(false); setMoveNoteData(null); setShowCategorySelector(false); }} className=bg-slate-100 p-1.5 rounded-full text-slate-400X size={16} button
              div
            div
            
            {!moveNoteData && (
              div className=p-4 flex-1
                textarea autoFocus className=w-full h-32 border-none focusring-0 text-base resize-none placeholdertext-slate-300 text-slate-700 placeholder=Escribe algo... value={newNote.content} onChange={(e) = setNewNote({...newNote, content e.target.value})} 
              div
            )}

            div className=p-4 bg-slate-50 border-t
              {(!showCategorySelector && !moveNoteData)  (
                div className=flex gap-2
                  button onClick={() = setShowCategorySelector(true)} className=flex-1 bg-white border border-slate-200 py-2.5 rounded-xl font-bold text-xs text-slate-600Elegir Temabutton
                  button onClick={() = handleSaveNote('FLOTANTE')} className=flex-1 bg-slate-900 text-white py-2.5 rounded-xl font-bold text-xsGuardarbutton
                div
              )  (
                div className=animate-in slide-in-from-bottom-2
                  {isCreatingCategory  (
                    div className=flex gap-1 items-center bg-white p-1 rounded-xl border border-indigo-200
                      input autoFocus type=text placeholder=Nuevo tema... className=flex-1 border-none focusring-0 px-3 py-1.5 text-xs value={newCategoryName} onChange={(e) = setNewCategoryName(e.target.value)} onKeyDown={(e) = e.key === 'Enter' && handleCreateAndSave()} 
                      button onClick={handleCreateAndSave} className=bg-indigo-600 text-white p-1.5 rounded-lgCheck size={16}button
                    div
                  )  (
                    
                      div className=grid grid-cols-2 gap-1.5 mb-3 max-h-48 overflow-y-auto no-scrollbar
                        {['FLOTANTE', ...categories].map(cat = (
                          div key={cat} className=group relative
                            button 
                              onClick={() = moveNoteData  handleMoveNote(cat)  handleSaveNote(cat)} 
                              className={`w-full p-2 rounded-lg text-[11px] font-bold text-left truncate border transition-all ${
                                moveNoteData.currentCat === cat 
                                 'bg-indigo-50 border-indigo-200 text-indigo-600' 
                                 'bg-white border-slate-100 text-slate-600 hoverborder-indigo-400'
                              }`}
                            
                              {cat}
                            button
                            {cat !== 'FLOTANTE' && (
                              button 
                                onClick={(e) = deleteCategory(e, cat)}
                                className=absolute right-1 top-12 -translate-y-12 p-1 text-slate-300 hovertext-red-500 opacity-0 group-hoveropacity-100 transition-opacity
                              
                                X size={12} 
                              button
                            )}
                          div
                        ))}
                        button onClick={() = setIsCreatingCategory(true)} className=p-2 border border-dashed border-indigo-200 text-indigo-600 rounded-lg text-[11px] font-bold bg-white text-center hoverbg-indigo-50
                          + Nuevo Tema
                        button
                      div
                      {!moveNoteData && (
                        button onClick={() = setShowCategorySelector(false)} className=w-full text-center text-slate-400 text-[9px] font-bold uppercase tracking-widest py-1Volverbutton
                      )}
                    
                  )}
                div
              )}
            div
          div
        div
      )}
    div
  );
};

export default App;