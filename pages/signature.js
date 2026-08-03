import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/Signatures.module.css';

const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

// FIXED SIGNATURE TEMPLATES
const DEFAULT_CORE_SIGS = {
    'none': '',
    'sig-1': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin-top: 24px;">
            <tr><td style="padding: 0; padding-bottom: 12px;">
                <span style="font-size: 13px; font-weight: 500; color: #0F172A;">MC# <span class="tpl-mc">123456</span></span><br>
                <span style="font-size: 13px; font-weight: 500; color: #0F172A;">May I have the information, please?</span><br><br>
                <span style="font-size: 13px; font-weight: 500; color: #0F172A;">Thanks,</span>
            </td></tr>
            <tr><td style="padding: 0;">
                <span class="tpl-name" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: -0.3px;">John Doe</span>
            </td></tr>
            <tr><td style="padding: 0; padding-bottom: 2px;">
                <span class="tpl-title" style="font-size: 13px; font-weight: 500; color: #C62026; text-transform: uppercase; letter-spacing: 0.5px;">Logistics Manager</span>
                <span class="tpl-phone-sep" style="font-size: 13px; color: #CBD5E1; margin: 0 6px;">&bull;</span>
                <a href="tel:5551234567" class="tpl-phone-link" style="font-size: 13px; font-weight: 400; color: #475569; text-decoration: none;"><span class="tpl-phone">(555) 123-4567</span></a>
            </td></tr>
            <tr><td style="padding: 0;">
                <span class="tpl-company" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: 1.2px; text-transform: uppercase;">COMPANY NAME INC</span>
            </td></tr>
        </table>
    `,
    'sig-2': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin-top: 24px;">
            <tr><td style="padding: 0; padding-bottom: 12px;">
                <span style="font-size: 13px; font-weight: 500; color: #0F172A;">MC# <span class="tpl-mc">123456</span></span><br>
                <span style="font-size: 13px; font-weight: 500; color: #0F172A;">Can we haul it on a 53' reefer?</span><br><br>
                <span style="font-size: 13px; font-weight: 500; color: #0F172A;">Thanks,</span>
            </td></tr>
            <tr><td style="padding: 0;">
                <span class="tpl-name" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: -0.3px;">John Doe</span>
            </td></tr>
            <tr><td style="padding: 0; padding-bottom: 2px;">
                <span class="tpl-title" style="font-size: 13px; font-weight: 500; color: #C62026; text-transform: uppercase; letter-spacing: 0.5px;">Logistics Manager</span>
                <span class="tpl-phone-sep" style="font-size: 13px; color: #CBD5E1; margin: 0 6px;">&bull;</span>
                <a href="tel:5551234567" class="tpl-phone-link" style="font-size: 13px; font-weight: 400; color: #475569; text-decoration: none;"><span class="tpl-phone">(555) 123-4567</span></a>
            </td></tr>
            <tr><td style="padding: 0;">
                <span class="tpl-company" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: 1.2px; text-transform: uppercase;">COMPANY NAME INC</span>
            </td></tr>
        </table>
    `,
    'sig-3': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin-top: 24px;">
            <tr><td style="padding: 0; padding-bottom: 2px;">
                <span class="tpl-name" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: -0.3px;">John Doe</span>
            </td></tr>
            <tr><td style="padding: 0; padding-bottom: 2px;">
                <span class="tpl-title" style="font-size: 13px; font-weight: 500; color: #C62026; text-transform: uppercase; letter-spacing: 0.5px;">Logistics Manager</span>
                <span class="tpl-phone-sep" style="font-size: 13px; color: #CBD5E1; margin: 0 6px;">&bull;</span>
                <a href="tel:5551234567" class="tpl-phone-link" style="font-size: 13px; font-weight: 400; color: #475569; text-decoration: none;"><span class="tpl-phone">(555) 123-4567</span></a>
            </td></tr>
            <tr><td style="padding: 0;">
                <span class="tpl-company" style="font-size: 13px; font-weight: 600; color: #0F172A; letter-spacing: 1.2px; text-transform: uppercase;">COMPANY NAME INC</span>
            </td></tr>
        </table>
    `
};

const ALL_ICONS = [
    'mark_email_read', 'local_shipping', 'star', 'warning', 'info', 'support_agent', 'verified', 'campaign', 'assignment_turned_in', 'attach_money',
    'bolt', 'schedule', 'tag', 'done_all', 'chat', 'forum', 'drafts', 'send', 'archive', 'inventory',
    'build', 'gavel', 'payment', 'receipt', 'shopping_cart', 'store', 'work', 'rocket_launch', 'flight', 'directions_boat',
    'map', 'pin_drop', 'public', 'business', 'person', 'group', 'handshake', 'thumb_up', 'favorite', 'lightbulb', 'api', 'code'
];

const ICON_COLORS = ['#007aff', '#ff3b30', '#34c759', '#af52de', '#ff9500', '#8e8e93', '#1d1d1f'];

export default function Signatures() {
    const [isDark, setIsDark] = useState(false);
    
    // Profiles
    const [profiles, setProfiles] = useState([]);
    const [activeProfileId, setActiveProfileId] = useState(null);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [profForm, setProfForm] = useState({ name: '', mc: '', title: '', phone: '', company: '', profileName: '' });
    
    // Compose Editor
    const [composeModalOpen, setComposeModalOpen] = useState(false);
    const [composeTitle, setComposeTitle] = useState("Compose Custom Email");
    const [composeNameInput, setComposeNameInput] = useState("");
    const [composeIcon, setComposeIcon] = useState("mark_email_read");
    const [composeIconColor, setComposeIconColor] = useState("#007aff");
    const [iconSearch, setIconSearch] = useState("");
    const [selectedSig, setSelectedSig] = useState("sig-3"); // The fixed signature attachment
    const [editingCustomId, setEditingCustomId] = useState(null);
    const [composeContent, setComposeContent] = useState("");

    // Templates
    const [customTemplates, setCustomTemplates] = useState([]);

    useEffect(() => {
        initProfiles();
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    // Jodit Config - We remove colors here to prevent the gray-text glitch
    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        buttons: ['source', '|', 'bold', 'italic', 'underline', 'strikethrough', '|', 'fontsize', '|', 'ul', 'ol', 'align', '|', 'table', 'link', 'hr', '|', 'undo', 'redo', 'fullsize'],
        height: 300,
        style: {
            background: isDark ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.5)',
            color: isDark ? '#f8fafc' : '#1d1d1f',
            fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
        }
    }), [isDark]);

    const initProfiles = () => {
        const storedProfiles = localStorage.getItem('signature_profiles_v3');
        let parsedProfiles = [];
        if (!storedProfiles) {
            parsedProfiles = [{ id: Date.now().toString(), profileName: "Main Profile", mc: "", name: "", title: "", phone: "", company: "" }];
            localStorage.setItem('signature_profiles_v3', JSON.stringify(parsedProfiles));
        } else {
            parsedProfiles = JSON.parse(storedProfiles);
        }
        let activeId = localStorage.getItem('active_profile_id') || parsedProfiles[0].id;
        if (!parsedProfiles.find(p => p.id === activeId)) activeId = parsedProfiles[0].id;
        
        setProfiles(parsedProfiles);
        setActiveProfileId(activeId);
        setCustomTemplates(JSON.parse(localStorage.getItem('signature_custom_templates')) || []);
    };

    const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || {};

    const openProfileModal = (prof = activeProfile) => {
        setProfForm({ ...prof });
        setProfileModalOpen(true);
    };

    const saveProfile = () => {
        if(!profForm.mc || !profForm.name || !profForm.company) return toast.error("Name, MC#, and Company are required");
        const updatedProfiles = profiles.map(p => p.id === activeProfileId ? { ...p, ...profForm, profileName: profForm.profileName || "My Profile" } : p);
        setProfiles(updatedProfiles);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        setProfileModalOpen(false);
        toast.success("Profile Updated");
    };

    const createNewProfile = () => {
        const newProfile = { id: Date.now().toString(), profileName: "New Profile", mc: "", name: "", title: "", phone: "", company: "" };
        const updatedProfiles = [...profiles, newProfile];
        setProfiles(updatedProfiles);
        setActiveProfileId(newProfile.id);
        localStorage.setItem('signature_profiles_v3', JSON.stringify(updatedProfiles));
        localStorage.setItem('active_profile_id', newProfile.id);
        openProfileModal(newProfile);
    };

    const resetAllData = () => {
        if(window.confirm("FACTORY RESET: Wipe all profiles and templates? Cannot be undone.")) {
            localStorage.clear();
            window.location.reload();
        }
    };

    const applyProfileDataToHTML = (htmlString, profile) => {
        if (!htmlString) return "";
        const temp = document.createElement('div');
        temp.innerHTML = htmlString;
        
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
            } else el.style.display = 'none';
        });
        temp.querySelectorAll('.tpl-phone-sep').forEach(el => {
            el.style.display = (profile.title && profile.phone) ? 'inline' : 'none';
        });
        return temp.innerHTML;
    };

    // THE FIX: Aggressive Sanitization to kill all dark-mode injected colors
    const sanitizeForEmail = (htmlString) => {
        const temp = document.createElement('div');
        temp.innerHTML = htmlString;
        
        const allElements = temp.querySelectorAll('*');
        for (let i = 0; i < allElements.length; i++) {
            const el = allElements[i];
            
            // Nuke any gray/white/dark text colors injected by WYSIWYG
            if (el.style.color) {
                const c = el.style.color.replace(/\s/g, '');
                if (c.includes('rgb(248,250,252)') || c.includes('#f8fafc') || c.includes('a1a1aa') || c.includes('rgb(161,161,170)')) {
                    el.style.color = '#0F172A'; // Force strong black for email
                }
            }
            // Nuke dark backgrounds
            if (el.style.backgroundColor) {
                const bg = el.style.backgroundColor.replace(/\s/g, '');
                if (bg.includes('rgba(0,0,0') || bg.includes('rgba(255,255,255') || bg.includes('#1c1c1e')) {
                    el.style.backgroundColor = ''; 
                }
            }
        }
        return temp.innerHTML;
    };

    const openGlobalComposeModal = () => {
        setEditingCustomId(null);
        setComposeTitle("Compose New Template");
        setComposeNameInput("");
        setComposeIcon('mark_email_read');
        setComposeIconColor('#007aff');
        setIconSearch("");
        setSelectedSig("sig-3");
        setComposeContent(`<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; color: #0F172A;"><br></div>`);
        setComposeModalOpen(true);
    };

    const editCustomTemplate = (id) => {
        const tpl = customTemplates.find(t => t.id === id);
        if(!tpl) return;
        setEditingCustomId(id);
        setComposeTitle("Edit Saved Email");
        setComposeNameInput(tpl.name);
        setComposeIcon(tpl.icon || 'mark_email_read');
        setComposeIconColor(tpl.iconColor || '#007aff');
        setSelectedSig(tpl.signatureType || 'sig-3');
        setComposeContent(tpl.bodyHTML || tpl.fullHTML); // Fallback for old templates
        setComposeModalOpen(true);
    };

    const saveCustomTemplate = () => {
        if (!composeNameInput.trim()) return toast.error("Template Name is required");
        const cleanBody = sanitizeForEmail(composeContent);
        
        const newTemplate = {
            id: editingCustomId || 'custom-' + Date.now(),
            profileId: activeProfileId,
            name: composeNameInput.trim(),
            icon: composeIcon,
            iconColor: composeIconColor,
            signatureType: selectedSig,
            bodyHTML: cleanBody
        };

        let updated = [...customTemplates];
        if (editingCustomId) updated = updated.map(t => t.id === editingCustomId ? newTemplate : t);
        else updated.push(newTemplate);

        setCustomTemplates(updated);
        localStorage.setItem('signature_custom_templates', JSON.stringify(updated));
        setComposeModalOpen(false);
        toast.success(editingCustomId ? "Template Updated!" : "Template Saved!");
    };

    const executeCopy = async (htmlPayload) => {
        const cleanHTML = sanitizeForEmail(htmlPayload);
        if (navigator.clipboard && window.ClipboardItem) {
            try {
                const temp = document.createElement('div');
                temp.innerHTML = cleanHTML;
                const data = [new ClipboardItem({
                    "text/plain": new Blob([temp.innerText], { type: "text/plain" }),
                    "text/html": new Blob([cleanHTML], { type: "text/html" })
                })];
                await navigator.clipboard.write(data);
                return toast.success("Copied flawlessly! ✨");
            } catch (err) { console.warn("Clipboard fallback"); }
        }
        
        // Fallback
        const tempDiv = document.createElement('div');
        tempDiv.style.all = 'initial'; tempDiv.style.position = 'absolute'; tempDiv.style.left = '-9999px';
        tempDiv.innerHTML = cleanHTML;
        document.body.appendChild(tempDiv);
        const selection = window.getSelection(); const range = document.createRange();
        range.selectNodeContents(tempDiv); selection.removeAllRanges(); selection.addRange(range);
        try { document.execCommand('copy'); toast.success("Copied flawlessly! ✨"); } 
        catch (err) { toast.error("Failed to copy"); }
        document.body.removeChild(tempDiv);
    };

    // Copies standard hardcoded templates
    const copyStandardSignature = (sigId) => {
        executeCopy(applyProfileDataToHTML(DEFAULT_CORE_SIGS[sigId], activeProfile));
    };

    // Copies custom template (Body + Selected Signature)
    const copyCustomTemplate = (tpl) => {
        const fullPayload = tpl.bodyHTML + DEFAULT_CORE_SIGS[tpl.signatureType];
        executeCopy(applyProfileDataToHTML(fullPayload, activeProfile));
    };

    const filteredIcons = ALL_ICONS.filter(icon => icon.includes(iconSearch.toLowerCase()));

    return (
        <>
        <Head><title>Email Signatures | Dispatch Pro</title></Head>
        <div className={styles.pageWrapper}>
            <div className={styles.container}>
                <div className={styles.header}>
                    <h1>Email Signatures</h1>
                    <div className={styles.headerActions}>
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className={styles.btnPrimary} onClick={openGlobalComposeModal}>
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>add</span> Compose
                        </motion.button>
                        <select className={styles.profileSelect} value={activeProfileId || ""} onChange={(e) => { setActiveProfileId(e.target.value); localStorage.setItem('active_profile_id', e.target.value); }}>
                            {profiles.map(p => <option key={p.id} value={p.id}>{p.profileName}</option>)}
                        </select>
                        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} className={styles.btnIcon} onClick={() => openProfileModal(activeProfile)} title="Edit Profile Details">
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>manage_accounts</span>
                        </motion.button>
                        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} className={`${styles.btnIcon} ${styles.btnDangerIcon}`} onClick={resetAllData} title="Factory Reset">
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>restart_alt</span>
                        </motion.button>
                    </div>
                </div>

                <div className={styles.templatesGrid}>
                    {/* Fixed Templates */}
                    {['sig-1', 'sig-2', 'sig-3'].map((sigId, i) => {
                        const titles = ["General Inquiry", "Reefer Inquiry", "Standard Signature"];
                        const icons = ["contact_mail", "ac_unit", "badge"];
                        const html = applyProfileDataToHTML(DEFAULT_CORE_SIGS[sigId], activeProfile);
                        return (
                            <motion.div key={sigId} className={styles.templateCard} whileHover="hover" initial="rest">
                                <div className={styles.cardTitle}>
                                    <div className={styles.cardTitleLeft}>
                                        <span className="material-icons-round" style={{ color: 'var(--ios-blue)' }}>{icons[i]}</span> {titles[i]}
                                    </div>
                                </div>
                                <div className={styles.previewPane}>
                                    <div style={{ width: '100%', opacity: 0.5 }} dangerouslySetInnerHTML={{ __html: html }}></div>
                                    {/* Glassy Hover Tooltip */}
                                    <motion.div 
                                        className={styles.glassyTooltip}
                                        variants={{ rest: { opacity: 0, y: 10, scale: 0.95, pointerEvents: 'none' }, hover: { opacity: 1, y: 0, scale: 1, pointerEvents: 'auto' } }}
                                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                    >
                                        <div dangerouslySetInnerHTML={{ __html: html }}></div>
                                    </motion.div>
                                </div>
                                <div className={styles.actionRow}>
                                    <button className={styles.btnPrimary} style={{ width: '100%' }} onClick={() => copyStandardSignature(sigId)}>
                                        <span className="material-icons-round">content_copy</span> Copy Signature
                                    </button>
                                </div>
                            </motion.div>
                        );
                    })}

                    {/* Custom Templates */}
                    {customTemplates.filter(t => t.profileId === activeProfileId || !t.profileId).map(tpl => {
                        const combinedHtml = applyProfileDataToHTML(tpl.bodyHTML + DEFAULT_CORE_SIGS[tpl.signatureType], activeProfile);
                        return (
                            <motion.div key={tpl.id} className={styles.templateCard} whileHover="hover" initial="rest">
                                <div className={styles.cardTitle}>
                                    <div className={styles.cardTitleLeft}>
                                        <span className="material-icons-round" style={{ color: tpl.iconColor || 'var(--ios-blue)' }}>{tpl.icon || 'mark_email_read'}</span>
                                        {tpl.name}
                                    </div>
                                    <button className={styles.btnIconSmall} onClick={() => { if(window.confirm("Delete?")) { setCustomTemplates(customTemplates.filter(t => t.id !== tpl.id)); localStorage.setItem('signature_custom_templates', JSON.stringify(customTemplates.filter(t => t.id !== tpl.id))); } }}>
                                        <span className="material-icons-round" style={{ fontSize: '16px' }}>delete</span>
                                    </button>
                                </div>
                                <div className={styles.previewPane}>
                                    <div style={{ width: '100%', opacity: 0.5 }} dangerouslySetInnerHTML={{ __html: combinedHtml }}></div>
                                    {/* Glassy Hover Tooltip */}
                                    <motion.div 
                                        className={styles.glassyTooltip}
                                        variants={{ rest: { opacity: 0, y: 10, scale: 0.95, pointerEvents: 'none' }, hover: { opacity: 1, y: 0, scale: 1, pointerEvents: 'auto' } }}
                                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                    >
                                        <div dangerouslySetInnerHTML={{ __html: combinedHtml }}></div>
                                    </motion.div>
                                </div>
                                <div className={styles.actionRow}>
                                    <button className={styles.btnPrimary} style={{ flex: 2 }} onClick={() => copyCustomTemplate(tpl)}>
                                        <span className="material-icons-round">content_copy</span> Copy
                                    </button>
                                    <button className={styles.btnSecondary} style={{ flex: 1 }} onClick={() => editCustomTemplate(tpl.id)}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>edit</span>
                                    </button>
                                </div>
                            </motion.div>
                        )
                    })}
                </div>
            </div>

            {/* PROFILE MODAL (GLASSY) */}
            <AnimatePresence>
                {profileModalOpen && (
                    <motion.div className={styles.modalOverlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <motion.div className={styles.glassCard} initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}>
                            <div className={styles.modalHeader}>
                                <h2>Signature Profile</h2>
                                <button className={styles.btnIcon} onClick={() => setProfileModalOpen(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            <div className={styles.scrollableContent}>
                                <div className={styles.inputGroup}>
                                    <label>Profile Name</label>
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
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
                                <button className={styles.btnSecondary} onClick={() => setProfileModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                                <button className={styles.btnPrimary} onClick={saveProfile} style={{ flex: 1 }}>Save Profile</button>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                <button className={styles.btnSecondary} onClick={createNewProfile} style={{ flex: 1 }}><span className="material-icons-round" style={{ fontSize: '16px' }}>add</span> New Profile</button>
                                {profiles.length > 1 && (
                                    <button className={`${styles.btnSecondary} ${styles.btnDanger}`} onClick={() => { if(window.confirm("Delete?")) { const rem = profiles.filter(p => p.id !== activeProfileId); setProfiles(rem); setActiveProfileId(rem[0].id); setProfileModalOpen(false); localStorage.setItem('signature_profiles_v3', JSON.stringify(rem)); } }} style={{ flex: 1 }}>
                                        <span className="material-icons-round" style={{ fontSize: '16px' }}>delete</span> Delete
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* COMPOSE CUSTOM EMAIL MODAL (GLASSY) */}
            <AnimatePresence>
                {composeModalOpen && (
                    <motion.div className={styles.modalOverlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <motion.div className={`${styles.glassCard} ${styles.glassCardLarge}`} initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}>
                            <div className={styles.modalHeader}>
                                <h2>{composeTitle}</h2>
                                <button className={styles.btnIcon} onClick={() => setComposeModalOpen(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            
                            <div className={styles.scrollableContentLarge}>
                                <div className={styles.inputGroup}>
                                    <label>Template Name</label>
                                    <input type="text" value={composeNameInput} onChange={e => setComposeNameInput(e.target.value)} placeholder="e.g. Check Call Update" />
                                </div>

                                <div className={styles.iconSelectionRow}>
                                    <div className={styles.inputGroup} style={{ flex: 1, marginBottom: 0 }}>
                                        <label>Select Icon</label>
                                        <input type="text" className={styles.iconSearch} placeholder="Search icons..." value={iconSearch} onChange={e => setIconSearch(e.target.value)} />
                                        <div className={styles.iconGrid}>
                                            {filteredIcons.slice(0, 20).map(icon => (
                                                <div key={icon} className={`${styles.iconOption} ${composeIcon === icon ? styles.iconOptionActive : ''}`} onClick={() => setComposeIcon(icon)} style={composeIcon === icon ? { backgroundColor: composeIconColor } : {}}>
                                                    <span className="material-icons-round">{icon}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className={styles.inputGroup} style={{ width: '100px', marginBottom: 0 }}>
                                        <label>Color</label>
                                        <div className={styles.colorGrid}>
                                            {ICON_COLORS.map(color => (
                                                <div key={color} className={`${styles.colorDot} ${composeIconColor === color ? styles.colorDotActive : ''}`} style={{ backgroundColor: color }} onClick={() => setComposeIconColor(color)} />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className={styles.inputGroup}>
                                    <label>Email Body</label>
                                    {/* Force text color strictly to black in wrapper to prevent WYSIWYG gray glitch */}
                                    <div style={{ color: '#0F172A', background: 'var(--bg-glass)', borderRadius: '12px', overflow: 'hidden' }}>
                                        <JoditEditor value={composeContent} config={joditConfig} onBlur={newContent => setComposeContent(newContent)} onChange={() => {}} />
                                    </div>
                                </div>

                                <div className={styles.inputGroup}>
                                    <label>Append Fixed Signature</label>
                                    <select className={styles.formatSelect} style={{ width: '100%' }} value={selectedSig} onChange={e => setSelectedSig(e.target.value)}>
                                        <option value="none">No Signature</option>
                                        <option value="sig-1">General Inquiry Signature</option>
                                        <option value="sig-2">Reefer Inquiry Signature</option>
                                        <option value="sig-3">Standard Signature (Default)</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
                                <button className={styles.btnSecondary} onClick={() => setComposeModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                                <button className={styles.btnSecondary} onClick={saveCustomTemplate} style={{ flex: 1 }}>
                                    <span className="material-icons-round" style={{ fontSize: '18px' }}>save</span> Save
                                </button>
                                <button className={styles.btnPrimary} onClick={() => { executeCopy(applyProfileDataToHTML(composeContent + DEFAULT_CORE_SIGS[selectedSig], activeProfile)); setComposeModalOpen(false); }} style={{ flex: 1.5 }}>
                                    <span className="material-icons-round" style={{ fontSize: '18px' }}>content_copy</span> Copy Email
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
        </>
    );
}
