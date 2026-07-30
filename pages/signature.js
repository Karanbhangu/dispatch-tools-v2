import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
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

    // --- TIPTAP EDITORS ---
    // 1. Core Editor (For editing the base signatures)
    const coreEditor = useEditor({
        extensions: [StarterKit],
        content: "",
        immediatelyRender: false,
        editorProps: { attributes: { class: styles.tiptapEditorArea } },
    });

    // 2. Compose Editor (For building full custom emails)
    const composeEditor = useEditor({
        extensions: [StarterKit],
        content: "",
        immediatelyRender: false,
        editorProps: { attributes: { class: styles.tiptapEditorArea } },
        onUpdate: ({ editor }) => {
            setComposePreviewHtml(editor.getHTML());
        }
    });

    // --- INITIALIZATION ---
    useEffect(() => {
        if (sessionStorage.getItem("isAppAuthenticated") === "true") {
            setIsAuthenticated(true);
            initProfiles();
        }
    }, []);

    const tryUnlock = () => {
        if (passwordInput === "0099") {
            sessionStorage.setItem("isAppAuthenticated", "true");
            setIsAuthenticated(true);
            initProfiles();
        } else {
            toast.error("Authentication Failed");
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
            toast.error("Name, MC#, and Company are required"); 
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
        toast.success("Profile Updated");
    };

    const createNewProfile = () => {
        const newProfile = { id: Date.now().toString(), profileName: "New Profile", mc: "", name: "", title: "", phone: "", company: "", customCore: {} };
        const updatedProfiles = [...profiles, newProfile];
        setProfiles(updatedProfiles);
        setActiveProfileId(newProfile.id);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        localStorage.setItem('active_profile_id', newProfile.id);
        openProfileModal(newProfile);
        toast.success("New Profile Created");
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
            toast.success("Profile Deleted");
        }
    };

    const switchProfile = (id) => {
        setActiveProfileId(id);
        localStorage.setItem('active_profile_id', id);
        toast.success("Profile switched");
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

    // --- CORE SIG MODAL ---
    const openCoreSigEditor = () => {
        setCoreSigSelect('sig-1');
        setCoreModalOpen(true);
        setTimeout(() => {
            coreEditor?.commands.setContent(getCoreHtml('sig-1'));
        }, 100);
    };

    const changeCoreSigSelect = (e) => {
        const val = e.target.value;
        setCoreSigSelect(val);
        coreEditor?.commands.setContent(getCoreHtml(val));
    };

    const saveCoreSig = () => {
        const editorHTML = coreEditor?.getHTML() || "";
        const cleanHTML = sanitizeForEmail(editorHTML);
        
        const updatedProfiles = profiles.map(p => {
            if (p.id === activeProfileId) {
                return { ...p, customCore: { ...p.customCore, [coreSigSelect]: cleanHTML } };
            }
            return p;
        });
        
        setProfiles(updatedProfiles);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        toast.success("Base Template Saved!");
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
            
            coreEditor?.commands.setContent(DEFAULT_CORE_SIGS[coreSigSelect]);
            toast.success("Restored to Default");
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
            const defaultBody = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px;"><p></p></div>`;
            const content = defaultBody + getCoreHtml('sig-3');
            composeEditor?.commands.setContent(content);
            setComposePreviewHtml(content);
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
            composeEditor?.commands.setContent(tpl.fullHTML);
            setComposePreviewHtml(tpl.fullHTML);
        }, 100);
    };

    const loadStarterTemplate = (e) => {
        const sigId = e.target.value;
        const defaultBody = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px;"><p></p></div>`;
        const content = defaultBody + getCoreHtml(sigId);
        composeEditor?.commands.setContent(content);
        setComposePreviewHtml(content);
    };

    const saveCustomTemplate = () => {
        const tName = composeNameInput.trim();
        if (!tName) { 
            toast.error("Template Name is required to save"); 
            return; 
        }

        const fullHTML = sanitizeForEmail(composeEditor?.getHTML() || "");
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
        toast.success(editingCustomId ? "Template Updated!" : "Template Saved!");
    };

    const deleteCustomTemplate = (id) => {
        if(window.confirm("Are you sure you want to delete this custom template?")) {
            const updated = customTemplates.filter(t => t.id !== id);
            setCustomTemplates(updated);
            localStorage.setItem('signature_custom_templates', JSON.stringify(updated));
            toast.success("Template Deleted");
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
                toast.success("Copied flawlessly!");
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
            toast.success("Copied flawlessly!");
        } catch (err) {
            toast.error("Failed to copy");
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

    // --- RENDER TIPTAP TOOLBAR ---
    const renderTiptapToolbar = (editorInstance) => {
        if (!editorInstance) return null;
        return (
            <div className={styles.editorToolbar}>
                <button
                    type="button"
                    onClick={() => editorInstance.chain().focus().toggleBold().run()}
                    className={editorInstance.isActive('bold') ? styles.toolbarBtnActive : styles.toolbarBtn}
                    title="Bold"
                >
                    <span className="material-icons-round">format_bold</span>
                </button>
                <button
                    type="button"
                    onClick={() => editorInstance.chain().focus().toggleItalic().run()}
                    className={editorInstance.isActive('italic') ? styles.toolbarBtnActive : styles.toolbarBtn}
                    title="Italic"
                >
                    <span className="material-icons-round">format_italic</span>
                </button>
                <button
                    type="button"
                    onClick={() => editorInstance.chain().focus().toggleStrike().run()}
                    className={editorInstance.isActive('strike') ? styles.toolbarBtnActive : styles.toolbarBtn}
                    title="Strikethrough"
                >
                    <span className="material-icons-round">format_strikethrough</span>
                </button>
                <div className={styles.toolbarDivider}></div>
                <button
                    type="button"
                    onClick={() => editorInstance.chain().focus().toggleBulletList().run()}
                    className={editorInstance.isActive('bulletList') ? styles.toolbarBtnActive : styles.toolbarBtn}
                    title="Bullet List"
                >
                    <span className="material-icons-round">format_list_bulleted</span>
                </button>
                <button
                    type="button"
                    onClick={() => editorInstance.chain().focus().toggleOrderedList().run()}
                    className={editorInstance.isActive('orderedList') ? styles.toolbarBtnActive : styles.toolbarBtn}
                    title="Numbered List"
                >
                    <span className="material-icons-round">format_list_numbered</span>
                </button>
                <div className={styles.toolbarDivider}></div>
                <button
                    type="button"
                    onClick={() => editorInstance.chain().focus().clearNodes().unsetAllMarks().run()}
                    className={styles.toolbarBtn}
                    title="Clear Formatting"
                >
                    <span className="material-icons-round">format_clear</span>
                </button>
            </div>
        );
    };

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
                            {renderTiptapToolbar(coreEditor)}
                            <div className={styles.editorWrapper}>
                                <EditorContent editor={coreEditor} />
                            </div>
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
                            
                            {renderTiptapToolbar(composeEditor)}
                            <div className={styles.editorWrapper}>
                                <EditorContent editor={composeEditor} />
                            </div>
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
        </div>
        </>
    );
}
