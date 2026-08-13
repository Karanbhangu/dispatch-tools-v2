import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/Signatures.module.css';

const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

const DEFAULT_CORE_SIGS = {
    'none': '',
    'sig-1': `
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            <tr><td style="padding: 0;">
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
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            <tr><td style="padding: 0;">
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
        <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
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

const ICON_DATA = [
    { id: 'mark_email_read', tags: ['email', 'mail', 'read', 'message'] },
    { id: 'local_shipping', tags: ['truck', 'van', 'shipping', 'delivery'] },
    { id: 'attach_money', tags: ['money', 'cash', 'dollar', 'pay'] },
    { id: 'warning', tags: ['alert', 'warning', 'error', 'danger'] },
    { id: 'info', tags: ['info', 'help', 'details'] },
    { id: 'support_agent', tags: ['support', 'agent', 'call', 'headset'] },
    { id: 'verified', tags: ['check', 'verified', 'done', 'success'] },
    { id: 'bolt', tags: ['fast', 'quick', 'lightning', 'flash'] },
    { id: 'public', tags: ['world', 'earth', 'global', 'web'] },
    { id: 'business', tags: ['company', 'building', 'office'] },
];

const ICON_COLORS = ['#007aff', '#ff3b30', '#34c759', '#af52de', '#ff9500', '#8e8e93', '#1d1d1f'];

export default function Signatures() {
    const [isDark, setIsDark] = useState(false);
    
    // Profiles
    const [profiles, setProfiles] = useState([]);
    const [activeProfileId, setActiveProfileId] = useState(null);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [profForm, setProfForm] = useState({ name: '', mc: '', title: '', phone: '', company: '', profileName: '' });
    
    // Compose
    const [composeModalOpen, setComposeModalOpen] = useState(false);
    const [composeTitle, setComposeTitle] = useState("Compose Custom Email");
    const [composeNameInput, setComposeNameInput] = useState("");
    const [composeIcon, setComposeIcon] = useState("mark_email_read");
    const [composeIconColor, setComposeIconColor] = useState("#007aff");
    const [iconSearch, setIconSearch] = useState("");
    const [selectedSig, setSelectedSig] = useState("sig-3"); 
    const [editingCustomId, setEditingCustomId] = useState(null);
    const [composeContent, setComposeContent] = useState("");

    // AI Email Rephraser
    const [aiModalOpen, setAiModalOpen] = useState(false);
    const [aiInput, setAiInput] = useState("");
    const [aiOutput, setAiOutput] = useState("");
    const [isAiLoading, setIsAiLoading] = useState(false);

    // Templates & UI
    const [customTemplates, setCustomTemplates] = useState([]);
    const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

    useEffect(() => {
        initProfiles();
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        buttons: ['source', '|', 'bold', 'italic', 'underline', 'strikethrough', '|', 'fontsize', '|', 'ul', 'ol', 'align', '|', 'table', 'link', 'hr', '|', 'undo', 'redo'],
        height: 280,
        style: {
            background: isDark ? '#1e293b' : '#ffffff',
            color: isDark ? '#f8fafc' : '#0f172a',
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

    const requestDeleteProfile = () => {
        setConfirmDialog({
            isOpen: true,
            title: 'Delete Profile',
            message: 'Are you sure you want to permanently delete this profile?',
            onConfirm: () => {
                const rem = profiles.filter(p => p.id !== activeProfileId);
                setProfiles(rem);
                setActiveProfileId(rem[0].id);
                setProfileModalOpen(false);
                localStorage.setItem('signature_profiles_v3', JSON.stringify(rem));
                setConfirmDialog({ isOpen: false });
                toast.success("Profile Deleted");
            }
        });
    };

    const requestDeleteTemplate = (id) => {
        setConfirmDialog({
            isOpen: true,
            title: 'Delete Template',
            message: 'Are you sure you want to delete this custom template?',
            onConfirm: () => {
                const rem = customTemplates.filter(t => t.id !== id);
                setCustomTemplates(rem);
                localStorage.setItem('signature_custom_templates', JSON.stringify(rem));
                setConfirmDialog({ isOpen: false });
                toast.success("Template Deleted");
            }
        });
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

    const sanitizeForEmail = (htmlString) => {
        const temp = document.createElement('div');
        temp.innerHTML = htmlString;
        
        const allElements = temp.querySelectorAll('*');
        for (let i = 0; i < allElements.length; i++) {
            const el = allElements[i];
            if (el.style.color) {
                const c = el.style.color.replace(/\s/g, '');
                if (c.includes('rgb(248,250,252)') || c.includes('#f8fafc') || c.includes('a1a1aa') || c.includes('rgb(161,161,170)')) {
                    el.style.color = '#0F172A'; 
                }
            }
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
        setComposeTitle("Edit Template");
        setComposeNameInput(tpl.name);
        setComposeIcon(tpl.icon || 'mark_email_read');
        setComposeIconColor(tpl.iconColor || '#007aff');
        setSelectedSig(tpl.signatureType || 'sig-3');
        setComposeContent(tpl.bodyHTML || tpl.fullHTML); 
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
                return toast.success("Copied to clipboard!");
            } catch (err) { console.warn("Clipboard fallback"); }
        }
        
        const tempDiv = document.createElement('div');
        tempDiv.style.all = 'initial'; tempDiv.style.position = 'absolute'; tempDiv.style.left = '-9999px';
        tempDiv.innerHTML = cleanHTML;
        document.body.appendChild(tempDiv);
        const selection = window.getSelection(); const range = document.createRange();
        range.selectNodeContents(tempDiv); selection.removeAllRanges(); selection.addRange(range);
        try { document.execCommand('copy'); toast.success("Copied to clipboard!"); } 
        catch (err) { toast.error("Failed to copy"); }
        document.body.removeChild(tempDiv);
    };

    const handleAiRephrase = async () => {
        if (!aiInput.trim()) return toast.error("Please enter a draft.");
        setIsAiLoading(true);
        try {
            const res = await fetch('/api/rephrase-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: aiInput })
            });
            if (!res.ok) throw new Error("AI Request Failed");
            const data = await res.json();
            setAiOutput(data.rephrased);
        } catch (error) {
            toast.error("AI failed to process.");
        } finally {
            setIsAiLoading(false);
        }
    };

    const useAiOutputInCompose = () => {
        if (!aiOutput) return;
        setAiModalOpen(false);
        setEditingCustomId(null);
        setComposeTitle("Compose AI Email");
        setComposeNameInput("AI Draft");
        setComposeIcon('mark_email_read');
        setComposeIconColor('#007aff');
        setIconSearch("");
        setSelectedSig("sig-3");
        const htmlFormatted = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; color: #0F172A;">${aiOutput.replace(/\n/g, '<br>')}</div>`;
        setComposeContent(htmlFormatted);
        setComposeModalOpen(true);
    };

    const filteredIcons = ICON_DATA.filter(iconObj => {
        const query = iconSearch.toLowerCase();
        if(!query) return true;
        return iconObj.id.includes(query) || iconObj.tags.some(tag => tag.includes(query));
    });

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Email Signatures | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/draw-rounded.svg?color=%23007aff" />
            </Head>

            <AnimatePresence>
                {confirmDialog.isOpen && (
                    <div className={styles.modalOverlay}>
                        <motion.div className={styles.modalCard} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ duration: 0.2 }}>
                            <div style={{ textAlign: 'center' }}>
                                <span className={`material-icons-round ${styles.confirmIcon}`}>warning</span>
                                <h3>{confirmDialog.title}</h3>
                                <p className={styles.modalSubtitle}>{confirmDialog.message}</p>
                            </div>
                            <div className={styles.actionRow}>
                                <button className={styles.btnSecondary} onClick={() => setConfirmDialog({ isOpen: false })}>Cancel</button>
                                <button className={`${styles.btnPrimary} ${styles.btnDanger}`} onClick={confirmDialog.onConfirm}>Delete</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* AI MODAL */}
            <AnimatePresence>
                {aiModalOpen && (
                    <div className={styles.modalOverlay}>
                        <motion.div className={`${styles.modalCard} ${styles.modalCardLarge}`} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
                            <div className={styles.modalHeader}>
                                <h2><span className="material-icons-round" style={{ color: '#8b5cf6' }}>auto_awesome</span> AI Draft</h2>
                                <button className={styles.btnIcon} onClick={() => setAiModalOpen(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            
                            <div className={styles.scrollableContent}>
                                <div className={styles.formGroup}>
                                    <label>Your Rough Draft</label>
                                    <textarea 
                                        className={styles.textArea} 
                                        rows={4} 
                                        value={aiInput} 
                                        onChange={(e) => setAiInput(e.target.value)} 
                                        placeholder="e.g. driver empty at 0800, need load back to chicago"
                                    />
                                </div>

                                <button className={styles.btnPrimary} style={{ width: '100%', background: '#8b5cf6', marginBottom: '20px' }} onClick={handleAiRephrase} disabled={isAiLoading || !aiInput.trim()}>
                                    {isAiLoading ? <span className="material-icons-round" style={{ animation: 'spin 1s linear infinite' }}>autorenew</span> : <span className="material-icons-round">magic_button</span>}
                                    {isAiLoading ? "Processing..." : "Rephrase"}
                                </button>

                                {aiOutput && (
                                    <motion.div className={styles.formGroup} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                        <label>AI Professional Output</label>
                                        <textarea className={styles.textArea} rows={6} value={aiOutput} onChange={(e) => setAiOutput(e.target.value)} />
                                    </motion.div>
                                )}
                            </div>
                            
                            <div className={styles.actionRow}>
                                <button className={styles.btnSecondary} onClick={() => setAiModalOpen(false)}>Cancel</button>
                                <button className={styles.btnDark} onClick={() => { navigator.clipboard.writeText(aiOutput); toast.success("Copied!"); }} disabled={!aiOutput}>
                                    <span className="material-icons-round">content_copy</span> Copy
                                </button>
                                <button className={styles.btnPrimary} onClick={useAiOutputInCompose} disabled={!aiOutput}>
                                    Use in Template
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* COMPOSE MODAL */}
            <AnimatePresence>
                {composeModalOpen && (
                    <div className={styles.modalOverlay}>
                        <motion.div className={`${styles.modalCard} ${styles.modalCardLarge}`} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
                            <div className={styles.modalHeader}>
                                <h2><span className="material-icons-round" style={{ color: '#007aff' }}>edit</span> {composeTitle}</h2>
                                <button className={styles.btnIcon} onClick={() => setComposeModalOpen(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            
                            <div className={styles.scrollableContent}>
                                <div className={styles.formGroup}>
                                    <label>Template Name</label>
                                    <input type="text" className={styles.input} value={composeNameInput} onChange={e => setComposeNameInput(e.target.value)} placeholder="e.g. Check Call Update" />
                                </div>

                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <label>Select Icon</label>
                                        </div>
                                        <div className={styles.iconGrid}>
                                            {filteredIcons.slice(0, 8).map(iconObj => (
                                                <div key={iconObj.id} className={`${styles.iconOption} ${composeIcon === iconObj.id ? styles.iconOptionActive : ''}`} onClick={() => setComposeIcon(iconObj.id)} style={composeIcon === iconObj.id ? { backgroundColor: composeIconColor } : {}}>
                                                    <span className="material-icons-round">{iconObj.id}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label>Color</label>
                                        <div className={styles.colorGrid}>
                                            {ICON_COLORS.map(color => (
                                                <div key={color} className={`${styles.colorDot} ${composeIconColor === color ? styles.colorDotActive : ''}`} style={{ backgroundColor: color }} onClick={() => setComposeIconColor(color)} />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className={styles.formGroup}>
                                    <label>Email Body</label>
                                    <div className={styles.joditWrapper}>
                                        <JoditEditor value={composeContent} config={joditConfig} onBlur={newContent => setComposeContent(newContent)} onChange={() => {}} />
                                    </div>
                                </div>

                                <div className={styles.formGroup}>
                                    <label>Append Fixed Signature</label>
                                    <select className={styles.select} value={selectedSig} onChange={e => setSelectedSig(e.target.value)}>
                                        <option value="none">No Signature</option>
                                        <option value="sig-1">General Inquiry Signature</option>
                                        <option value="sig-2">Reefer Inquiry Signature</option>
                                        <option value="sig-3">Standard Signature (Default)</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div className={styles.actionRow}>
                                <button className={styles.btnSecondary} onClick={() => setComposeModalOpen(false)}>Cancel</button>
                                <button className={styles.btnDark} onClick={saveCustomTemplate}>Save</button>
                                <button className={styles.btnPrimary} onClick={() => { executeCopy(applyProfileDataToHTML(composeContent + DEFAULT_CORE_SIGS[selectedSig], activeProfile)); setComposeModalOpen(false); }}>
                                    <span className="material-icons-round">content_copy</span> Copy Full Email
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* PROFILE MODAL */}
            <AnimatePresence>
                {profileModalOpen && (
                    <div className={styles.modalOverlay}>
                        <motion.div className={styles.modalCard} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}>
                            <div className={styles.modalHeader}>
                                <h2><span className="material-icons-round" style={{ color: '#007aff' }}>manage_accounts</span> Profile Info</h2>
                                <button className={styles.btnIcon} onClick={() => setProfileModalOpen(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            <div className={styles.scrollableContent}>
                                <div className={styles.formGroup}>
                                    <label>Profile Name</label>
                                    <input type="text" className={styles.input} value={profForm.profileName} onChange={e => setProfForm({...profForm, profileName: e.target.value})} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label>Company MC#</label>
                                    <input type="text" className={styles.input} value={profForm.mc} onChange={e => setProfForm({...profForm, mc: e.target.value})} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label>Your Name</label>
                                    <input type="text" className={styles.input} value={profForm.name} onChange={e => setProfForm({...profForm, name: e.target.value})} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label>Designation</label>
                                    <input type="text" className={styles.input} value={profForm.title} onChange={e => setProfForm({...profForm, title: e.target.value})} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label>Phone</label>
                                    <input type="text" className={styles.input} value={profForm.phone} onChange={e => setProfForm({...profForm, phone: e.target.value})} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label>Company Name</label>
                                    <input type="text" className={styles.input} value={profForm.company} onChange={e => setProfForm({...profForm, company: e.target.value})} />
                                </div>
                            </div>
                            <div className={styles.actionRow} style={{ marginTop: '20px' }}>
                                <button className={styles.btnSecondary} onClick={() => setProfileModalOpen(false)}>Cancel</button>
                                <button className={styles.btnPrimary} onClick={saveProfile}>Save Profile</button>
                            </div>
                            <div className={styles.actionRow} style={{ marginTop: '10px' }}>
                                <button className={styles.btnSecondary} onClick={createNewProfile} style={{ flex: 1 }}>New Profile</button>
                                {profiles.length > 1 && (
                                    <button className={`${styles.btnSecondary} ${styles.btnDanger}`} onClick={requestDeleteProfile} style={{ flex: 1 }}>
                                        Delete
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <div className={styles.container}>
                <div className={styles.headerGroup}>
                    <h1 className={styles.pageTitle}>
                        <span className={`material-icons-round ${styles.titleIcon}`}>history_edu</span> 
                        Email Signatures
                    </h1>
                    
                    <div className={styles.headerActions}>
                        <button className={`${styles.btnPrimary} ${styles.btnAi}`} onClick={() => setAiModalOpen(true)}>
                            <span className="material-icons-round">auto_awesome</span> AI Draft
                        </button>
                        <button className={styles.btnPrimary} onClick={openGlobalComposeModal}>
                            <span className="material-icons-round">add</span> Compose
                        </button>
                        <div className={styles.profileSelectGroup}>
                            <select className={styles.select} value={activeProfileId || ""} onChange={(e) => { setActiveProfileId(e.target.value); localStorage.setItem('active_profile_id', e.target.value); }}>
                                {profiles.map(p => <option key={p.id} value={p.id}>{p.profileName}</option>)}
                            </select>
                            <button className={styles.btnIcon} onClick={() => openProfileModal(activeProfile)}>
                                <span className="material-icons-round">settings</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div className={styles.mailGrid}>
                    {/* Fixed Templates */}
                    {['sig-1', 'sig-2', 'sig-3'].map((sigId, i) => {
                        const titles = ["General Inquiry", "Reefer Inquiry", "Standard Signature"];
                        const icons = ["contact_mail", "ac_unit", "badge"];
                        const html = applyProfileDataToHTML(DEFAULT_CORE_SIGS[sigId], activeProfile);
                        return (
                            <motion.div key={sigId} className={styles.mailCard} layout>
                                <div className={styles.mailHeader}>
                                    <div className={styles.mailRow}>
                                        <span className={styles.mailLabel}>To:</span>
                                        <span className={styles.mailValue}>driver@logistics.com</span>
                                    </div>
                                    <div className={styles.mailRow}>
                                        <span className={styles.mailLabel}>Subject:</span>
                                        <span className={styles.mailSubject}>
                                            <span className="material-icons-round" style={{ fontSize: '15px', color: '#007aff' }}>{icons[i]}</span>
                                            {titles[i]}
                                        </span>
                                    </div>
                                </div>
                                <div className={styles.mailBody}>
                                    <div className={styles.fakeMailText}>
                                        <div className={styles.fakeLine} style={{ width: '40%' }}></div>
                                        <div className={styles.fakeLine} style={{ width: '80%' }}></div>
                                        <div className={styles.fakeLine} style={{ width: '60%' }}></div>
                                    </div>
                                    <div className={styles.signaturePreviewWrapper}>
                                        <div dangerouslySetInnerHTML={{ __html: html }}></div>
                                        <div className={styles.fadeOverlay}></div>
                                    </div>
                                </div>
                                <div className={styles.mailActions}>
                                    <button className={styles.btnPrimary} style={{ width: '100%' }} onClick={() => executeCopy(html)}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>send</span> Copy
                                    </button>
                                </div>
                            </motion.div>
                        );
                    })}

                    {/* Custom Templates */}
                    {customTemplates.filter(t => t.profileId === activeProfileId || !t.profileId).map((tpl) => {
                        const combinedHtml = applyProfileDataToHTML(tpl.bodyHTML + DEFAULT_CORE_SIGS[tpl.signatureType], activeProfile);
                        return (
                            <motion.div key={tpl.id} className={styles.mailCard} layout>
                                <div className={styles.mailHeader}>
                                    <div className={styles.mailRow}>
                                        <span className={styles.mailLabel}>To:</span>
                                        <span className={styles.mailValue}>dispatch@broker.com</span>
                                    </div>
                                    <div className={styles.mailRow}>
                                        <span className={styles.mailLabel}>Subject:</span>
                                        <span className={styles.mailSubject}>
                                            <span className="material-icons-round" style={{ fontSize: '15px', color: tpl.iconColor || '#007aff' }}>{tpl.icon || 'mark_email_read'}</span>
                                            {tpl.name}
                                        </span>
                                    </div>
                                    <button className={styles.mailDeleteBtn} onClick={() => requestDeleteTemplate(tpl.id)}>
                                        <span className="material-icons-round">delete</span>
                                    </button>
                                </div>
                                <div className={styles.mailBody}>
                                    <div className={styles.fakeMailText}>
                                        <div className={styles.fakeLine} style={{ width: '35%' }}></div>
                                        <div className={styles.fakeLine} style={{ width: '75%' }}></div>
                                        <div className={styles.fakeLine} style={{ width: '50%' }}></div>
                                    </div>
                                    <div className={styles.signaturePreviewWrapper}>
                                        <div dangerouslySetInnerHTML={{ __html: combinedHtml }}></div>
                                        <div className={styles.fadeOverlay}></div>
                                    </div>
                                </div>
                                <div className={styles.mailActions}>
                                    <button className={styles.btnPrimary} style={{ flex: 2 }} onClick={() => executeCopy(combinedHtml)}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>send</span> Copy
                                    </button>
                                    <button className={styles.btnSecondary} style={{ flex: 1 }} onClick={() => editCustomTemplate(tpl.id)}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>edit</span> Edit
                                    </button>
                                </div>
                            </motion.div>
                        )
                    })}
                </motion.div>
            </div>
        </div>
    );
}
