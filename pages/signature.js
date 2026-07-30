import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import styles from '../styles/Signatures.module.css';

const DEFAULT_CORE_SIGS = {
    'sig-1': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            <tr>
                <td style="padding: 0; padding-bottom: 12px;">
                    <span style="font-size: 13px; font-weight: 500; color: #0F172A;">MC# <span class="tpl-mc">123456</span></span><br>
                    <span style="font-size: 13px; font-weight: 500; color: #0F172A;">May I have the information, please?</span><br><br>
                    <span style="font-size: 13px; font-weight: 500; color: #0F172A;">Thanks,</span>
                </td>
            </tr>
            <tr>
                <td style="padding: 0;">
                    <span class="tpl-name" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: -0.3px;">John Doe</span>
                </td>
            </tr>
            <tr>
                <td style="padding: 0; padding-bottom: 2px;">
                    <span class="tpl-title" style="font-size: 13px; font-weight: 500; color: #C62026; text-transform: uppercase; letter-spacing: 0.5px;">Logistics Manager</span>
                    <span class="tpl-phone-sep" style="font-size: 13px; color: #CBD5E1; margin: 0 6px;">&bull;</span>
                    <a href="tel:5551234567" class="tpl-phone-link" style="font-size: 13px; font-weight: 400; color: #475569; text-decoration: none;"><span class="tpl-phone">(555) 123-4567</span></a>
                </td>
            </tr>
            <tr>
                <td style="padding: 0;">
                    <span class="tpl-company" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: 1.2px; text-transform: uppercase;">COMPANY NAME INC</span>
                </td>
            </tr>
        </table>
    `,
    'sig-2': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            <tr>
                <td style="padding: 0; padding-bottom: 12px;">
                    <span style="font-size: 13px; font-weight: 500; color: #0F172A;">MC# <span class="tpl-mc">123456</span></span><br>
                    <span style="font-size: 13px; font-weight: 500; color: #0F172A;">Can we haul it on a 53' reefer?</span><br><br>
                    <span style="font-size: 13px; font-weight: 500; color: #0F172A;">Thanks,</span>
                </td>
            </tr>
            <tr>
                <td style="padding: 0;">
                    <span class="tpl-name" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: -0.3px;">John Doe</span>
                </td>
            </tr>
            <tr>
                <td style="padding: 0; padding-bottom: 2px;">
                    <span class="tpl-title" style="font-size: 13px; font-weight: 500; color: #C62026; text-transform: uppercase; letter-spacing: 0.5px;">Logistics Manager</span>
                    <span class="tpl-phone-sep" style="font-size: 13px; color: #CBD5E1; margin: 0 6px;">&bull;</span>
                    <a href="tel:5551234567" class="tpl-phone-link" style="font-size: 13px; font-weight: 400; color: #475569; text-decoration: none;"><span class="tpl-phone">(555) 123-4567</span></a>
                </td>
            </tr>
            <tr>
                <td style="padding: 0;">
                    <span class="tpl-company" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: 1.2px; text-transform: uppercase;">COMPANY NAME INC</span>
                </td>
            </tr>
        </table>
    `,
    'sig-3': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            <tr>
                <td style="padding: 0; padding-bottom: 2px;">
                    <span class="tpl-name" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: -0.3px;">John Doe</span>
                </td>
            </tr>
            <tr>
                <td style="padding: 0; padding-bottom: 2px;">
                    <span class="tpl-title" style="font-size: 13px; font-weight: 500; color: #C62026; text-transform: uppercase; letter-spacing: 0.5px;">Logistics Manager</span>
                    <span class="tpl-phone-sep" style="font-size: 13px; color: #CBD5E1; margin: 0 6px;">&bull;</span>
                    <a href="tel:5551234567" class="tpl-phone-link" style="font-size: 13px; font-weight: 400; color: #475569; text-decoration: none;"><span class="tpl-phone">(555) 123-4567</span></a>
                </td>
            </tr>
            <tr>
                <td style="padding: 0;">
                    <span class="tpl-company" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: 1.2px; text-transform: uppercase;">COMPANY NAME INC</span>
                </td>
            </tr>
        </table>
    `
};

const TEMPLATE_ICONS = [
    'mark_email_read', 'local_shipping', 'star', 'warning', 'info', 
    'support_agent', 'verified', 'campaign', 'assignment_turned_in', 'attach_money'
];

export default function Signatures() {
    // --- STATE ---
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [passwordInput, setPasswordInput] = useState("");
    
    // Profiles
    const [profiles, setProfiles] = useState([]);
    const [activeProfileId, setActiveProfileId] = useState(null);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [profForm, setProfForm] = useState({ name: '', mc: '', title: '', phone: '', company: '', profileName: '' });
    
    // Core Editor
    const [coreModalOpen, setCoreModalOpen] = useState(false);
    const [coreSigSelect, setCoreSigSelect] = useState('sig-1');
    
    // Compose Editor
    const [composeModalOpen, setComposeModalOpen] = useState(false);
    const [composeTitle, setComposeTitle] = useState("Compose / Save Custom Email");
    const [composeNameInput, setComposeNameInput] = useState("");
    const [composeIcon, setComposeIcon] = useState("mark_email_read");
    const [editingCustomId, setEditingCustomId] = useState(null);
    const [composePreviewHtml, setComposePreviewHtml] = useState("");

    // Templates
    const [customTemplates, setCustomTemplates] = useState([]);
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });
    
    // Editor State tracking
    const [activeTools, setActiveTools] = useState({});

    // --- REFS ---
    const coreEditorRef = useRef(null);
    const composeEditorRef = useRef(null);
    const savedSelection = useRef(null);
    
    // Box model uncontrolled refs
    const boxRefs = {
        core: { mt: useRef(), mb: useRef(), ml: useRef(), mr: useRef(), pt: useRef(), pb: useRef(), pl: useRef(), pr: useRef(), bgc: useRef() },
        comp: { mt: useRef(), mb: useRef(), ml: useRef(), mr: useRef(), pt: useRef(), pb: useRef(), pl: useRef(), pr: useRef(), bgc: useRef() }
    };

    // --- INITIALIZATION ---
    useEffect(() => {
        if (sessionStorage.getItem("isAppAuthenticated") === "true") {
            setIsAuthenticated(true);
            initProfiles();
        }
    }, []);

    const showToast = (message, type = "success") => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message, type }), 2500);
    };

    const tryUnlock = () => {
        if (passwordInput === "0099") {
            sessionStorage.setItem("isAppAuthenticated", "true");
            setIsAuthenticated(true);
            initProfiles();
        } else {
            showToast("Authentication Failed", "error");
            setPasswordInput("");
        }
    };

    // --- PROFILES ENGINE ---
    const initProfiles = () => {
        const storedProfiles = localStorage.getItem('signature_profiles_v3');
        let parsedProfiles = [];
        if (!storedProfiles) {
            parsedProfiles = [{
                id: Date.now().toString(), profileName: "Main Profile",
                mc: "", name: "", title: "", phone: "", company: "", customCore: {} 
            }];
            localStorage.setItem('signature_profiles_v3', JSON.stringify(parsedProfiles));
        } else {
            parsedProfiles = JSON.parse(storedProfiles);
        }
        
        let activeId = localStorage.getItem('active_profile_id') || parsedProfiles[0].id;
        if (!parsedProfiles.find(p => p.id === activeId)) activeId = parsedProfiles[0].id;
        
        setProfiles(parsedProfiles);
        setActiveProfileId(activeId);
        
        const cTpls = JSON.parse(localStorage.getItem('signature_custom_templates')) || [];
        setCustomTemplates(cTpls);

        if (parsedProfiles.length === 1 && !parsedProfiles[0].name) {
            openProfileModal(parsedProfiles[0]);
        }
    };

    const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || {};

    const openProfileModal = (prof = activeProfile) => {
        setProfForm({
            profileName: prof.profileName || '',
            mc: prof.mc || '',
            name: prof.name || '',
            title: prof.title || '',
            phone: prof.phone || '',
            company: prof.company || ''
        });
        setProfileModalOpen(true);
    };

    const saveProfile = () => {
        if(!profForm.mc || !profForm.name || !profForm.company) { 
            showToast("Name, MC#, and Company are required", "error"); 
            return; 
        }
        
        const updatedProfiles = profiles.map(p => {
            if (p.id === activeProfileId) {
                return { ...p, ...profForm, profileName: profForm.profileName || "My Profile" };
            }
            return p;
        });
        
        setProfiles(updatedProfiles);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        setProfileModalOpen(false);
        showToast("Profile Updated");
    };

    const createNewProfile = () => {
        const newProfile = { id: Date.now().toString(), profileName: "New Profile", mc: "", name: "", title: "", phone: "", company: "", customCore: {} };
        const updatedProfiles = [...profiles, newProfile];
        setProfiles(updatedProfiles);
        setActiveProfileId(newProfile.id);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        localStorage.setItem('active_profile_id', newProfile.id);
        openProfileModal(newProfile);
        showToast("New Profile Created");
    };

    const deleteCurrentProfile = () => {
        if (profiles.length <= 1) return;
        if (window.confirm("Are you sure you want to delete this profile?")) {
            const updatedProfiles = profiles.filter(p => p.id !== activeProfileId);
            setProfiles(updatedProfiles);
            setActiveProfileId(updatedProfiles[0].id);
            localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
            localStorage.setItem('active_profile_id', updatedProfiles[0].id);
            setProfileModalOpen(false);
            showToast("Profile Deleted");
        }
    };

    const resetAllData = () => {
        if(window.confirm("FACTORY RESET: Are you sure you want to completely wipe all profiles, templates, and settings? This cannot be undone.")) {
            localStorage.removeItem('signature_profiles_v3');
            localStorage.removeItem('signature_profiles_v2');
            localStorage.removeItem('signature_profile');
            localStorage.removeItem('signature_custom_templates');
            localStorage.removeItem('active_profile_id');
            window.location.reload();
        }
    };

    // --- TEMPLATE PARSER ---
    const applyProfileDataToHTML = (htmlString, profile) => {
        if (!htmlString) return "";
        let processed = htmlString;
        
        const temp = document.createElement('div');
        temp.innerHTML = processed;
        
        temp.querySelectorAll('.tpl-mc').forEach(el => el.innerText = profile.mc || "123456");
        temp.querySelectorAll('.tpl-name').forEach(el => el.innerText = profile.name || "John Doe");
        temp.querySelectorAll('.tpl-company').forEach(el => el.innerText = profile.company || "Company Name Inc");
        
        temp.querySelectorAll('.tpl-title').forEach(el => {
            el.innerText = profile.title || ""; 
            el.style.display = profile.title ? 'inline' : 'none';
        });
        
        temp.querySelectorAll('.tpl-phone-link').forEach(el => {
            if (profile.phone) {
                el.style.display = 'inline'; 
                const pSpan = el.querySelector('.tpl-phone');
                if (pSpan) pSpan.innerText = profile.phone;
                el.href = 'tel:' + profile.phone.replace(/\D/g, '');
            } else {
                el.style.display = 'none';
            }
        });
        
        temp.querySelectorAll('.tpl-phone-sep').forEach(el => {
            el.style.display = (profile.title && profile.phone) ? 'inline' : 'none';
        });
        
        return temp.innerHTML;
    };

    const getCoreHtml = (sigId) => {
        if (activeProfile.customCore && activeProfile.customCore[sigId]) {
            return activeProfile.customCore[sigId];
        }
        return DEFAULT_CORE_SIGS[sigId];
    };

    // --- EDITOR SELECTION & FOCUS ENGINE ---
    const saveSelectionObj = () => {
        const sel = window.getSelection();
        if (sel.getRangeAt && sel.rangeCount) {
            savedSelection.current = sel.getRangeAt(0);
        }
        updateToolStates();
    };

    const restoreSelectionObj = () => {
        if (savedSelection.current) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(savedSelection.current);
        }
    };

    const updateToolStates = () => {
        const tools = ['bold', 'italic', 'underline', 'strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight', 'insertUnorderedList', 'insertOrderedList'];
        let states = {};
        tools.forEach(tool => {
            states[tool] = document.queryCommandState(tool);
        });
        setActiveTools(states);
    };

    const formatText = (command, value=null, editorRef) => {
        if(!editorRef.current) return;
        restoreSelectionObj();
        editorRef.current.focus();
        document.execCommand(command, false, value);
        updateToolStates();
        if (editorRef === composeEditorRef) updateComposePreview();
    };

    const applyInlineStyle = (styleProp, value, editorRef) => {
        if(!editorRef.current) return;
        restoreSelectionObj();
        editorRef.current.focus();
        
        const sel = window.getSelection();
        if (sel.rangeCount > 0 && !sel.isCollapsed) {
            let range = sel.getRangeAt(0);
            let span = document.createElement("span");
            span.style[styleProp] = value;
            span.appendChild(range.extractContents());
            range.insertNode(span);
            
            sel.removeAllRanges();
            let newRange = document.createRange();
            newRange.selectNodeContents(span);
            sel.addRange(newRange);
            
            if(editorRef === composeEditorRef) updateComposePreview();
        } else {
            showToast("Please highlight text first", "error");
        }
    };

    const applyBoxStyle = (editorRef, prefix) => {
        restoreSelectionObj();
        
        const refs = boxRefs[prefix];
        const mt = refs.mt.current?.value;
        const mb = refs.mb.current?.value;
        const pl = refs.pl.current?.value;
        const pr = refs.pr.current?.value;
        const pt = refs.pt.current?.value;
        const pb = refs.pb.current?.value;
        const ml = refs.ml.current?.value;
        const mr = refs.mr.current?.value;
        const bgc = refs.bgc.current?.value;

        let sel = window.getSelection();
        if(sel.rangeCount === 0 && editorRef.current) {
            editorRef.current.focus();
            sel = window.getSelection();
        }

        document.execCommand('formatBlock', false, 'DIV');
        
        sel = window.getSelection();
        let node = sel.anchorNode;
        if(node && node.nodeType === 3) node = node.parentNode;
        
        let block = node ? node.closest('div, p, li, h1, h2, h3, h4, h5, h6, ul, ol') : null;

        if (block && !block.classList.contains(styles.richEditor)) {
            if(mt) block.style.marginTop = mt + 'px';
            if(mb) block.style.marginBottom = mb + 'px';
            if(ml) block.style.marginLeft = ml + 'px';
            if(mr) block.style.marginRight = mr + 'px';
            if(pt) block.style.paddingTop = pt + 'px';
            if(pb) block.style.paddingBottom = pb + 'px';
            if(pl) block.style.paddingLeft = pl + 'px';
            if(pr) block.style.paddingRight = pr + 'px';
            if(bgc && bgc !== '#ffffff') block.style.backgroundColor = bgc;
            
            if(editorRef === composeEditorRef) updateComposePreview();
            showToast("Box styling applied!");
        } else {
            showToast("Could not apply style. Try typing text first.", "error");
        }
    };

    const insertLink = (editorRef) => {
        restoreSelectionObj();
        const sel = window.getSelection();
        let linkText = sel.toString();
        
        if(!linkText) {
            linkText = window.prompt("Enter text to display:");
            if(!linkText) return;
        }
        
        const url = window.prompt("Enter the link URL (e.g., https://google.com):", "https://");
        if (url && url !== "https://") {
            if(sel.toString()) {
                document.execCommand('createLink', false, url);
            } else {
                const a = document.createElement('a');
                a.href = url;
                a.innerText = linkText;
                if(sel.rangeCount > 0) sel.getRangeAt(0).insertNode(a);
            }
            if(editorRef === composeEditorRef) updateComposePreview();
        }
    };

    const handleEditorKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            document.execCommand('insertLineBreak');
        }
    };

    // --- CORE SIG MODAL ---
    const openCoreSigEditor = () => {
        setCoreSigSelect('sig-1');
        setCoreModalOpen(true);
        setTimeout(() => {
            if (coreEditorRef.current) {
                coreEditorRef.current.innerHTML = getCoreHtml('sig-1');
            }
        }, 100);
    };

    const changeCoreSigSelect = (e) => {
        const val = e.target.value;
        setCoreSigSelect(val);
        if (coreEditorRef.current) {
            coreEditorRef.current.innerHTML = getCoreHtml(val);
        }
    };

    const saveCoreSig = () => {
        if (!coreEditorRef.current) return;
        const editorHTML = sanitizeForEmail(coreEditorRef.current.innerHTML);
        
        const updatedProfiles = profiles.map(p => {
            if (p.id === activeProfileId) {
                return { ...p, customCore: { ...p.customCore, [coreSigSelect]: editorHTML } };
            }
            return p;
        });
        
        setProfiles(updatedProfiles);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        showToast("Base Template Saved!");
    };

    const restoreDefaultCoreSig = () => {
        if(window.confirm("Restore this base template to its original hardcoded format?")) {
            const updatedProfiles = profiles.map(p => {
                if (p.id === activeProfileId) {
                    const newCustomCore = { ...p.customCore };
                    delete newCustomCore[coreSigSelect];
                    return { ...p, customCore: newCustomCore };
                }
                return p;
            });
            setProfiles(updatedProfiles);
            localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
            
            if (coreEditorRef.current) {
                coreEditorRef.current.innerHTML = DEFAULT_CORE_SIGS[coreSigSelect];
            }
            showToast("Restored to Default");
        }
    };

    // --- COMPOSE EMAIL MODAL ---
    const openGlobalComposeModal = () => {
        setEditingCustomId(null);
        setComposeTitle("Compose / Save Custom Email");
        setComposeNameInput("");
        setComposeIcon('mark_email_read');
        setComposeModalOpen(true);
        
        setTimeout(() => {
            if (composeEditorRef.current) {
                // FIXED: Adding a proper initialized block to prevent the giant cursor glitch
                const defaultBody = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px;"><br></div>`;
                composeEditorRef.current.innerHTML = defaultBody + getCoreHtml('sig-3');
                updateComposePreview();
            }
        }, 100);
    };

    const editCustomTemplate = (id) => {
        const tpl = customTemplates.find(t => t.id === id);
        if(!tpl) return;
        
        setEditingCustomId(id);
        setComposeTitle("Edit Saved Email");
        setComposeNameInput(tpl.name);
        setComposeIcon(tpl.icon || 'mark_email_read');
        setComposeModalOpen(true);
        
        setTimeout(() => {
            if (composeEditorRef.current) {
                composeEditorRef.current.innerHTML = tpl.fullHTML;
                updateComposePreview();
            }
        }, 100);
    };

    const loadStarterTemplate = (e) => {
        const sigId = e.target.value;
        if (composeEditorRef.current) {
            const defaultBody = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px;"><br></div>`;
            composeEditorRef.current.innerHTML = defaultBody + getCoreHtml(sigId);
            updateComposePreview();
        }
    };

    const updateComposePreview = () => {
        if (composeEditorRef.current) {
            setComposePreviewHtml(composeEditorRef.current.innerHTML);
        }
    };

    const saveCustomTemplate = () => {
        const tName = composeNameInput.trim();
        if (!tName) { 
            showToast("Template Name is required to save", "error"); 
            return; 
        }

        const fullHTML = sanitizeForEmail(composeEditorRef.current.innerHTML);
        let updatedTemplates = [...customTemplates];
        
        if (editingCustomId) {
            const idx = updatedTemplates.findIndex(t => t.id === editingCustomId);
            if(idx > -1) {
                updatedTemplates[idx] = { ...updatedTemplates[idx], name: tName, fullHTML, icon: composeIcon };
            }
        } else {
            updatedTemplates.push({
                id: 'custom-' + Date.now(),
                profileId: activeProfileId,
                name: tName,
                icon: composeIcon,
                fullHTML: fullHTML
            });
        }

        setCustomTemplates(updatedTemplates);
        localStorage.setItem('signature_custom_templates', JSON.stringify(updatedTemplates));
        setComposeModalOpen(false);
        showToast(editingCustomId ? "Template Updated!" : "Template Saved!");
    };

    const deleteCustomTemplate = (id) => {
        if(window.confirm("Are you sure you want to delete this custom template?")) {
            const updated = customTemplates.filter(t => t.id !== id);
            setCustomTemplates(updated);
            localStorage.setItem('signature_custom_templates', JSON.stringify(updated));
            showToast("Template Deleted");
        }
    };

    // --- CLIPBOARD ENGINE ---
    const sanitizeForEmail = (htmlString) => {
        const temp = document.createElement('div');
        temp.innerHTML = htmlString;
        
        const allElements = temp.querySelectorAll('*');
        for (let i = 0; i < allElements.length; i++) {
            const el = allElements[i];
            const bg = el.style.backgroundColor ? el.style.backgroundColor.replace(/\s/g, '') : '';
            
            if (bg === 'rgb(255,255,255)' || bg === '#ffffff' || 
                bg === 'rgb(245,245,247)' || bg === '#f5f5f7' || 
                bg === 'rgb(5,5,5)' || bg === '#050505' ||
                bg === 'rgb(28,28,30)' || bg === '#1c1c1e' ||
                bg === 'transparent' || bg === 'rgba(0,0,0,0)') {
                el.style.backgroundColor = ''; 
            }
        }
        
        const fonts = temp.querySelectorAll('font');
        for (let i = 0; i < fonts.length; i++) {
            const font = fonts[i];
            font.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
            font.removeAttribute('face');
            if (font.size) {
                const sizeMap = { '1': '10px', '2': '13px', '3': '16px', '4': '18px', '5': '24px', '6': '32px', '7': '48px' };
                font.style.fontSize = sizeMap[font.size] || '16px';
                font.removeAttribute('size');
            }
            if (font.color) { font.style.color = font.color; font.removeAttribute('color'); }
        }
        return temp.innerHTML;
    };

    const executeCopy = async (htmlPayload) => {
        const cleanHTML = sanitizeForEmail(htmlPayload);
        
        if (navigator.clipboard && window.ClipboardItem) {
            try {
                const temp = document.createElement('div');
                temp.innerHTML = cleanHTML;
                const textPlain = temp.innerText;
                
                const data = [new ClipboardItem({
                    "text/plain": new Blob([textPlain], { type: "text/plain" }),
                    "text/html": new Blob([cleanHTML], { type: "text/html" })
                })];
                
                await navigator.clipboard.write(data);
                showToast("Copied flawlessly!");
                return;
            } catch (err) {
                console.warn("Clipboard API failed, using fallback.", err);
            }
        }
        
        // Fallback
        const tempDiv = document.createElement('div');
        tempDiv.style.all = 'initial';
        tempDiv.style.background = 'transparent'; 
        tempDiv.style.position = 'absolute';
        tempDiv.style.left = '-9999px';
        tempDiv.innerHTML = cleanHTML;
        document.body.appendChild(tempDiv);
        
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(tempDiv);
        selection.removeAllRanges();
        selection.addRange(range);
        
        try {
            document.execCommand('copy');
            showToast("Copied flawlessly!");
        } catch (err) {
            showToast("Failed to copy", "error");
        }
        
        selection.removeAllRanges();
        document.body.removeChild(tempDiv);
    };

    const copyComposedMessage = () => {
        const payload = applyProfileDataToHTML(composePreviewHtml, activeProfile);
        executeCopy(payload);
        setComposeModalOpen(false);
    };

    const copySignature = (htmlString) => {
        const payload = applyProfileDataToHTML(htmlString, activeProfile);
        executeCopy(payload);
    };

    // --- RENDER HELPERS ---
    const renderToolbar = (editorRef, prefix) => (
        <div className={styles.editorToolbar}>
            <div className={styles.pxInputWrapper} title="Font Size (px)">
                <input type="number" min="8" max="100" placeholder="Size" onChange={(e) => {
                    if(e.target.value){ applyInlineStyle('fontSize', e.target.value + 'px', editorRef); e.target.value=''; }
                }} />
                <span>px</span>
            </div>
            <select className={styles.formatSelect} defaultValue="" onChange={(e) => {
                if(e.target.value){ applyInlineStyle('fontWeight', e.target.value, editorRef); e.target.value=''; }
            }}>
                <option value="" disabled hidden>Font Weight</option>
                <option value="100">100 - Thin</option>
                <option value="200">200 - Extra Light</option>
                <option value="300">300 - Light</option>
                <option value="400">400 - Regular</option>
                <option value="500">500 - Medium</option>
                <option value="600">600 - Semi-Bold</option>
                <option value="700">700 - Bold</option>
                <option value="800">800 - Extra Bold</option>
                <option value="900">900 - Black</option>
            </select>
            <div className={styles.toolbarDivider}></div>
            
            <label className={styles.colorPickerLabel} title="Text Color" onMouseDown={e => e.preventDefault()}>
                <span className="material-icons-round">format_color_text</span>
                <input type="color" defaultValue="#0f172a" onChange={e => formatText('foreColor', e.target.value, editorRef)} />
            </label>
            <label className={styles.colorPickerLabel} title="Highlight Color" onMouseDown={e => e.preventDefault()}>
                <span className="material-icons-round">format_color_fill</span>
                <input type="color" defaultValue="#ffffff" onChange={e => formatText('hiliteColor', e.target.value, editorRef)} />
            </label>
            <div className={styles.toolbarDivider}></div>

            <button type="button" className={`${styles.formatBtn} ${activeTools.bold ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('bold', null, editorRef)} title="Bold"><span className="material-icons-round">format_bold</span></button>
            <button type="button" className={`${styles.formatBtn} ${activeTools.italic ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('italic', null, editorRef)} title="Italic"><span className="material-icons-round">format_italic</span></button>
            <button type="button" className={`${styles.formatBtn} ${activeTools.underline ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('underline', null, editorRef)} title="Underline"><span className="material-icons-round">format_underlined</span></button>
            <button type="button" className={`${styles.formatBtn} ${activeTools.strikeThrough ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('strikeThrough', null, editorRef)} title="Strikethrough"><span className="material-icons-round">strikethrough_s</span></button>
            <div className={styles.toolbarDivider}></div>

            <button type="button" className={`${styles.formatBtn} ${activeTools.justifyLeft ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('justifyLeft', null, editorRef)} title="Align Left"><span className="material-icons-round">format_align_left</span></button>
            <button type="button" className={`${styles.formatBtn} ${activeTools.justifyCenter ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('justifyCenter', null, editorRef)} title="Align Center"><span className="material-icons-round">format_align_center</span></button>
            <button type="button" className={`${styles.formatBtn} ${activeTools.justifyRight ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('justifyRight', null, editorRef)} title="Align Right"><span className="material-icons-round">format_align_right</span></button>
            <div className={styles.toolbarDivider}></div>

            <button type="button" className={`${styles.formatBtn} ${activeTools.insertUnorderedList ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('insertUnorderedList', null, editorRef)} title="Bullet List"><span className="material-icons-round">format_list_bulleted</span></button>
            <button type="button" className={`${styles.formatBtn} ${activeTools.insertOrderedList ? styles.formatBtnActive : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => formatText('insertOrderedList', null, editorRef)} title="Numbered List"><span className="material-icons-round">format_list_numbered</span></button>
            
            <div className={styles.toolbarDivider}></div>
            <div className={styles.boxModelWrapper} style={{ position: 'relative' }}>
                <button type="button" className={styles.formatBtn} title="Box Styling (Margins/Padding/BG)"><span className="material-icons-round">format_paint</span></button>
                <div className={styles.boxModelPopup}>
                    <label>Margin (px)</label>
                    <div className={styles.row}>
                        <div><input type="number" ref={boxRefs[prefix].mt} placeholder="Top" /></div>
                        <div><input type="number" ref={boxRefs[prefix].mb} placeholder="Bot" /></div>
                        <div><input type="number" ref={boxRefs[prefix].ml} placeholder="Lft" /></div>
                        <div><input type="number" ref={boxRefs[prefix].mr} placeholder="Rgt" /></div>
                    </div>
                    <label>Padding (px)</label>
                    <div className={styles.row}>
                        <div><input type="number" ref={boxRefs[prefix].pt} placeholder="Top" /></div>
                        <div><input type="number" ref={boxRefs[prefix].pb} placeholder="Bot" /></div>
                        <div><input type="number" ref={boxRefs[prefix].pl} placeholder="Lft" /></div>
                        <div><input type="number" ref={boxRefs[prefix].pr} placeholder="Rgt" /></div>
                    </div>
                    <label>Block Background Color</label>
                    <input type="color" ref={boxRefs[prefix].bgc} style={{width:'100%', height:'32px', border:'none', padding:0, cursor:'pointer'}} defaultValue="#ffffff" />
                    <button type="button" className={styles.btnPrimary} style={{width:'100%', padding:'6px', fontSize:'0.8rem', marginTop:'8px'}} onMouseDown={e => e.preventDefault()} onClick={() => applyBoxStyle(editorRef, prefix)}>Apply Box Style</button>
                </div>
            </div>

            <div className={styles.toolbarDivider}></div>
            <button type="button" className={styles.formatBtn} onMouseDown={e => e.preventDefault()} onClick={() => insertLink(editorRef)} title="Insert Link"><span className="material-icons-round">link</span></button>
            <button type="button" className={styles.formatBtn} onMouseDown={e => e.preventDefault()} onClick={() => formatText('unlink', null, editorRef)} title="Remove Link"><span className="material-icons-round">link_off</span></button>
            <button type="button" className={styles.formatBtn} onMouseDown={e => e.preventDefault()} onClick={() => formatText('removeFormat', null, editorRef)} title="Clear Formatting"><span className="material-icons-round">format_clear</span></button>
        </div>
    );

    // Auth Overlay
    if (!isAuthenticated) {
        return (
            <div className={styles.modalOverlay}>
                <div className={styles.loginCard}>
                    <span className="material-icons-round" style={{ fontSize: '48px', color: 'var(--ios-blue)', marginBottom: '16px', display: 'inline-block' }}>lock_person</span>
                    <h2 style={{ color: 'var(--text-main)' }}>System Access</h2>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.95rem' }}>Enter your authorization PIN to access signatures.</p>
                    <input 
                        type="password" 
                        placeholder="••••" 
                        maxLength={4} 
                        autoFocus 
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && tryUnlock()}
                    />
                    <button onClick={tryUnlock} className={styles.btnPrimary} style={{ width: '100%' }}>
                        Unlock Signatures
                    </button>
                </div>
            </div>
        );
    }

    return (
        <>
        <Head>
            <title>Email Signatures</title>
        </Head>
        <div className={styles.pageWrapper}>
            <div className={styles.container}>
                <div className={styles.header}>
                    <h1>Email Signatures</h1>
                    <div className={styles.headerActions}>
                        <button className={styles.btnPrimary} onClick={openGlobalComposeModal}>
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>add</span> Compose
                        </button>
                        
                        <select 
                            className={styles.profileSelect} 
                            value={activeProfileId || ""} 
                            onChange={(e) => switchProfile(e.target.value)}
                        >
                            {profiles.map(p => <option key={p.id} value={p.id}>{p.profileName}</option>)}
                        </select>
                        
                        <button className={styles.btnSecondary} onClick={() => openProfileModal(activeProfile)} title="Edit Profile Details">
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>manage_accounts</span>
                        </button>
                        <button className={styles.btnSecondary} onClick={openCoreSigEditor} title="Edit Base Signatures">
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>draw</span>
                        </button>
                        <button className={`${styles.btnSecondary} ${styles.btnDanger}`} onClick={resetAllData} title="Factory Reset App">
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>restart_alt</span>
                        </button>
                    </div>
                </div>

                <div className={styles.templatesGrid}>
                    {/* Hardcoded Templates */}
                    {['sig-1', 'sig-2', 'sig-3'].map((sigId, i) => {
                        const titles = ["General Inquiry", "Reefer Inquiry", "Standard Signature"];
                        const icons = ["contact_mail", "ac_unit", "badge"];
                        const html = applyProfileDataToHTML(getCoreHtml(sigId), activeProfile);
                        return (
                            <div key={sigId} className={styles.templateCard}>
                                <div className={styles.cardTitle}>
                                    <div className={styles.cardTitleLeft}>
                                        <span className="material-icons-round" style={{ color: 'var(--ios-blue)' }}>{icons[i]}</span> {titles[i]}
                                    </div>
                                </div>
                                <div className={styles.previewPane}>
                                    <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: html }}></div>
                                    <div className={styles.ellipsisFade}>. . .</div>
                                </div>
                                <div className={styles.actionRow}>
                                    <button className={styles.btnPrimary} style={{ width: '100%' }} onClick={() => copySignature(getCoreHtml(sigId))}>
                                        <span className="material-icons-round">content_copy</span> Copy Signature
                                    </button>
                                </div>
                            </div>
                        );
                    })}

                    {/* Custom Templates */}
                    {customTemplates.filter(t => t.profileId === activeProfileId || !t.profileId).map(tpl => {
                        const html = applyProfileDataToHTML(tpl.fullHTML, activeProfile);
                        return (
                            <div key={tpl.id} className={styles.templateCard}>
                                <div className={styles.cardTitle}>
                                    <div className={styles.cardTitleLeft}>
                                        <span className="material-icons-round" style={{ color: 'var(--ios-blue)' }}>{tpl.icon || 'mark_email_read'}</span>
                                        {tpl.name}
                                    </div>
                                    <button className={styles.btnIcon} onClick={() => deleteCustomTemplate(tpl.id)} title="Delete Template">
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>delete</span>
                                    </button>
                                </div>
                                <div className={styles.previewPane}>
                                    <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: html }}></div>
                                    <div className={styles.ellipsisFade}>. . .</div>
                                </div>
                                <div className={styles.actionRow}>
                                    <button className={styles.btnPrimary} style={{ flex: 2 }} onClick={() => copySignature(tpl.fullHTML)}>
                                        <span className="material-icons-round">content_copy</span> Copy
                                    </button>
                                    <button className={styles.btnSecondary} style={{ flex: 1 }} onClick={() => editCustomTemplate(tpl.id)} title="Edit Full Template">
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>edit</span>
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* Profile Modal */}
            {profileModalOpen && (
                <div className={styles.modalOverlay}>
                    <div className={styles.profileCard}>
                        <div className={styles.modalHeader}>
                            <h2>Signature Profile</h2>
                            <button className={styles.btnIcon} onClick={() => setProfileModalOpen(false)}>
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <p>Setup or edit your signature details.</p>
                        
                        <div className={styles.inputGroup}>
                            <label>Profile Name <span>(e.g., Main, Support)</span></label>
                            <input type="text" value={profForm.profileName} onChange={e => setProfForm({...profForm, profileName: e.target.value})} placeholder="e.g. Main Profile" />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Company MC#</label>
                            <input type="text" value={profForm.mc} onChange={e => setProfForm({...profForm, mc: e.target.value})} placeholder="e.g. 123456" />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Your Name</label>
                            <input type="text" value={profForm.name} onChange={e => setProfForm({...profForm, name: e.target.value})} placeholder="e.g. John Doe" />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Designation <span>(Optional)</span></label>
                            <input type="text" value={profForm.title} onChange={e => setProfForm({...profForm, title: e.target.value})} placeholder="e.g. Logistics Manager" />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Phone Number <span>(Optional)</span></label>
                            <input type="text" value={profForm.phone} onChange={e => setProfForm({...profForm, phone: e.target.value})} placeholder="e.g. (555) 123-4567" />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Company Name</label>
                            <input type="text" value={profForm.company} onChange={e => setProfForm({...profForm, company: e.target.value})} placeholder="e.g. MK Xpress Inc" />
                        </div>
                        
                        <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
                            <button className={styles.btnSecondary} onClick={() => setProfileModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                            <button className={styles.btnPrimary} onClick={saveProfile} style={{ flex: 1 }}>Save Profile</button>
                        </div>
                        <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                            <button className={styles.btnSecondary} onClick={createNewProfile} style={{ flex: 1 }}><span className="material-icons-round" style={{ fontSize: '16px' }}>add</span> New Profile</button>
                            {profiles.length > 1 && (
                                <button className={`${styles.btnSecondary} ${styles.btnDanger}`} onClick={deleteCurrentProfile} style={{ flex: 1 }}><span className="material-icons-round" style={{ fontSize: '16px' }}>delete</span> Delete</button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Core Signatures Editor Modal */}
            {coreModalOpen && (
                <div className={styles.modalOverlay}>
                    {/* FIXED: Merging base profileCard with large override restores the background and scroll boundaries */}
                    <div className={`${styles.profileCard} ${styles.profileCardLarge}`}>
                        <div className={styles.modalHeader}>
                            <h2>Edit Base Templates</h2>
                            <button className={styles.btnIcon} onClick={() => setCoreModalOpen(false)}>
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <p>Rewrite the core templates for this profile using the advanced editor.</p>
                        
                        <div className={styles.inputGroup}>
                            <label>Select Base Signature to Edit</label>
                            <select value={coreSigSelect} className={styles.formatSelect} style={{ width:'100%', maxWidth:'100%' }} onChange={changeCoreSigSelect}>
                                <option value="sig-1">General Inquiry</option>
                                <option value="sig-2">Reefer Inquiry</option>
                                <option value="sig-3">Standard Signature</option>
                            </select>
                        </div>

                        <div className={styles.inputGroup}>
                            <label>Design Editor</label>
                            {renderToolbar(coreEditorRef, 'core')}
                            <div 
                                ref={coreEditorRef}
                                className={styles.richEditor} 
                                contentEditable={true} 
                                placeholder="Design your base signature here..." 
                                onMouseUp={saveSelectionObj} 
                                onKeyUp={(e) => { handleEditorKeyDown(e); saveSelectionObj(); }} 
                                onMouseLeave={saveSelectionObj}
                            ></div>
                        </div>
                        
                        <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
                            <button className={styles.btnSecondary} onClick={() => setCoreModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                            <button className={`${styles.btnSecondary} ${styles.btnDanger}`} onClick={restoreDefaultCoreSig} style={{ flex: 1 }} title="Restore to hardcoded default">
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>settings_backup_restore</span> Default
                            </button>
                            <button className={styles.btnPrimary} onClick={saveCoreSig} style={{ flex: 1.5 }}>
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>save</span> Save Base
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Compose Custom Email Modal */}
            {composeModalOpen && (
                <div className={styles.modalOverlay}>
                    {/* FIXED: Merging base profileCard restores the background and scroll boundaries */}
                    <div className={`${styles.profileCard} ${styles.profileCardLarge}`}>
                        <div className={styles.modalHeader}>
                            <h2 id="composeModalTitle">{composeTitle}</h2>
                            <button className={styles.btnIcon} onClick={() => setComposeModalOpen(false)}>
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <p>You have full control. Edit the entire email exactly as you want it to look.</p>
                        
                        <div className={styles.inputGroup}>
                            <label>Template Name <span>(Required to save)</span></label>
                            <input type="text" value={composeNameInput} onChange={e => setComposeNameInput(e.target.value)} placeholder="e.g. Check Call Update" />
                        </div>

                        <div className={styles.inputGroup}>
                            <label>Template Icon</label>
                            <div className={styles.iconSelector}>
                                {TEMPLATE_ICONS.map(icon => (
                                    <span 
                                        key={icon}
                                        className={`${styles.iconOption} ${composeIcon === icon ? styles.iconOptionActive : ''}`}
                                        onClick={() => setComposeIcon(icon)}
                                    >
                                        <span className="material-icons-round">{icon}</span>
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className={styles.inputGroup}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                                <label>Full Email Editor</label>
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>Start with:</span>
                                    <select className={styles.formatSelect} defaultValue="sig-3" onChange={loadStarterTemplate}>
                                        <option value="sig-1">General Inquiry</option>
                                        <option value="sig-2">Reefer Inquiry</option>
                                        <option value="sig-3">Standard Signature</option>
                                    </select>
                                </div>
                            </div>
                            
                            {renderToolbar(composeEditorRef, 'comp')}
                            <div 
                                ref={composeEditorRef}
                                className={styles.richEditor} 
                                contentEditable={true} 
                                placeholder="Start typing your email here..." 
                                onMouseUp={saveSelectionObj} 
                                onKeyUp={(e) => { handleEditorKeyDown(e); saveSelectionObj(); }} 
                                onInput={updateComposePreview}
                                onMouseLeave={saveSelectionObj}
                            ></div>
                        </div>
                        
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)', marginBottom: '6px', marginLeft: '4px' }}>Live Email Preview</label>
                        <div className={styles.composePreviewBox}>
                            <div dangerouslySetInnerHTML={{ __html: applyProfileDataToHTML(composePreviewHtml, activeProfile) }}></div>
                        </div>
                        
                        <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
                            <button className={styles.btnSecondary} onClick={() => setComposeModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                            <button className={styles.btnSecondary} onClick={saveCustomTemplate} style={{ flex: 1 }}>
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>save</span> Save Template
                            </button>
                            <button className={styles.btnPrimary} onClick={copyComposedMessage} style={{ flex: 1.5 }}>
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>content_copy</span> Copy Full
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast Notification */}
            <div className={`${styles.toast} ${toast.show ? styles.toastShow : ''}`}>
                <span className={`material-icons-round ${toast.type === 'error' ? styles.toastIconError : styles.toastIcon}`}>
                    {toast.type === 'success' ? 'check_circle' : 'error_outline'}
                </span>
                <span>{toast.message}</span>
            </div>
        </div></>

    );
}