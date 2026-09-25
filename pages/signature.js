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
    { id: 'local_shipping', tags: ['truck', 'van', 'shipping', 'delivery', 'logistics', 'freight'] },
    { id: 'attach_money', tags: ['money', 'cash', 'dollar', 'pay', 'payment', 'finance'] },
    { id: 'warning', tags: ['alert', 'warning', 'error', 'danger'] },
    { id: 'info', tags: ['info', 'help', 'details'] },
    { id: 'support_agent', tags: ['support', 'agent', 'call', 'headset'] },
    { id: 'verified', tags: ['check', 'verified', 'done', 'success'] },
    { id: 'campaign', tags: ['announcement', 'loudspeaker', 'shout'] },
    { id: 'assignment_turned_in', tags: ['task', 'done', 'complete', 'assignment'] },
    { id: 'bolt', tags: ['fast', 'quick', 'lightning', 'flash'] },
    { id: 'schedule', tags: ['time', 'clock', 'schedule', 'wait', 'appointment'] },
    { id: 'tag', tags: ['number', 'hash', 'tag', 'id'] },
    { id: 'chat', tags: ['chat', 'message', 'text'] },
    { id: 'inventory', tags: ['box', 'package', 'inventory', 'stock'] },
    { id: 'build', tags: ['fix', 'repair', 'tool', 'wrench'] },
    { id: 'gavel', tags: ['legal', 'law', 'hammer', 'auction'] },
    { id: 'receipt', tags: ['bill', 'receipt', 'invoice', 'paper'] },
    { id: 'rocket_launch', tags: ['rocket', 'launch', 'fast', 'boost'] },
    { id: 'flight', tags: ['plane', 'air', 'flight', 'travel'] },
    { id: 'directions_boat', tags: ['boat', 'ship', 'ocean', 'sea'] },
    { id: 'pin_drop', tags: ['location', 'map', 'pin', 'gps'] },
    { id: 'public', tags: ['world', 'earth', 'global', 'web'] },
    { id: 'business', tags: ['company', 'building', 'office'] },
    { id: 'person', tags: ['user', 'person', 'profile'] },
    { id: 'handshake', tags: ['deal', 'handshake', 'agree'] }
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
    const [allIconsModal, setAllIconsModal] = useState(false);
    const [selectedSig, setSelectedSig] = useState("sig-3"); 
    const [editingCustomId, setEditingCustomId] = useState(null);
    const [composeContent, setComposeContent] = useState("");

    // Dynamic Variables State
    const [variableModalOpen, setVariableModalOpen] = useState(false);
    const [pendingVariables, setPendingVariables] = useState([]);
    const [variableValues, setVariableValues] = useState({});
    const [pendingCopyHtml, setPendingCopyHtml] = useState("");

    // AI Email Rephraser State
    const [aiModalOpen, setAiModalOpen] = useState(false);
    const [aiInput, setAiInput] = useState("");
    const [aiOutput, setAiOutput] = useState("");
    const [isAiLoading, setIsAiLoading] = useState(false);

    // Templates & UI State
    const [customTemplates, setCustomTemplates] = useState([]);
    const [tooltipState, setTooltipState] = useState({ visible: false, x: 0, y: 0, html: "" });
    const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

    useEffect(() => {
        initProfiles();
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    // FIX 1: Added high z-index to Jodit config so dropdowns escape cleanly
    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        zIndex: 99999, // Forces tooltips and dropdowns to the very front
        buttons: ['source', '|', 'bold', 'italic', 'underline', 'strikethrough', '|', 'fontsize', '|', 'ul', 'ol', 'align', '|', 'table', 'link', 'hr', '|', 'undo', 'redo', 'fullsize'],
        height: 280,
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
        setComposeTitle("Edit Saved Email");
        setComposeNameInput(tpl.name);
        setComposeIcon(tpl.icon || 'mark_email_read');
        setComposeIconColor(tpl.iconColor || '#007aff');
        setSelectedSig(tpl.signatureType || 'sig-3');
        setComposeContent(tpl.bodyHTML || tpl.fullHTML || ""); 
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

    // --- DYNAMIC VARIABLES COPY ENGINE ---
    const handleInitiateCopy = (htmlPayload) => {
        const cleanTextMatch = htmlPayload.replace(/(<([^>]+)>)/gi, "");
        const regex = /\$\{([^}]+)\}/g;
        const matches = [...cleanTextMatch.matchAll(regex)];
        
        const uniqueVars = [...new Set(matches.map(m => m[1].trim()))];

        if (uniqueVars.length > 0) {
            setPendingCopyHtml(htmlPayload);
            setPendingVariables(uniqueVars);
            
            const initialValues = {};
            uniqueVars.forEach(v => {
                if (v.startsWith('dropdown_')) {
                    const parts = v.split('_');
                    initialValues[v] = parts.length > 2 ? parts[2] : '';
                } else {
                    initialValues[v] = '';
                }
            });
            setVariableValues(initialValues);
            setVariableModalOpen(true);
        } else {
            executeCopy(htmlPayload);
        }
    };

    const executeVariableCopy = () => {
        let compiledHtml = pendingCopyHtml;
        
        pendingVariables.forEach(varName => {
            const escapedVar = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const variablePattern = new RegExp(`\\$\\s*\\{?\\s*(<[^>]+>)*\\s*` + escapedVar.split('').join('(?:<[^>]+>)*') + `\\s*(<[^>]+>)*\\s*\\}`, 'g');
            
            const replacementValue = variableValues[varName] !== undefined && variableValues[varName] !== '' 
                ? variableValues[varName] 
                : '';
                
            compiledHtml = compiledHtml.replace(variablePattern, replacementValue);
        });

        executeCopy(compiledHtml);
        setVariableModalOpen(false);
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

    // --- AI EMAIL REPHRASER LOGIC ---
    const handleAiRephrase = async () => {
        if (!aiInput.trim()) return toast.error("Please enter a draft to rephrase.");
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
            toast.error("AI failed to process the text.");
        } finally {
            setIsAiLoading(false);
        }
    };

    const useAiOutputInCompose = () => {
        if (!aiOutput) return;
        setAiModalOpen(false);
        setEditingCustomId(null);
        setComposeTitle("Compose AI Email");
        setComposeNameInput("AI Drafted Email");
        setComposeIcon('mark_email_read');
        setComposeIconColor('#007aff');
        setIconSearch("");
        setSelectedSig("sig-3");
        const htmlFormatted = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; color: #0F172A;">${aiOutput.replace(/\n/g, '<br>')}</div>`;
        setComposeContent(htmlFormatted);
        setComposeModalOpen(true);
    };

    const handlePreviewHover = (e, htmlStr) => {
        setTooltipState({ visible: true, x: e.clientX, y: e.clientY, html: htmlStr });
    };
    const handlePreviewMove = (e) => {
        if(tooltipState.visible) setTooltipState(prev => ({ ...prev, x: e.clientX, y: e.clientY }));
    };
    const handlePreviewLeave = () => {
        setTooltipState(prev => ({ ...prev, visible: false }));
    };

    const filteredIcons = ICON_DATA.filter(iconObj => {
        const query = iconSearch.toLowerCase();
        if(!query) return true;
        return iconObj.id.includes(query) || iconObj.tags.some(tag => tag.includes(query));
    });

    return (
        <>
        <Head><title>Email Signatures | Dispatch Pro</title><link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/draw-rounded.svg?color=%23007aff" /></Head>
        
        {/* CURSOR HOVER TOOLTIP PORTAL */}
        <AnimatePresence>
            {tooltipState.visible && (
                <motion.div 
                    className={styles.cursorTooltip}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    style={{ left: tooltipState.x + 15, top: tooltipState.y + 15 }}
                >
                    <div dangerouslySetInnerHTML={{ __html: tooltipState.html }}></div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* --- ENHANCED DYNAMIC VARIABLES MODAL --- */}
        <AnimatePresence>
            {variableModalOpen && (
                <motion.div className={styles.modalOverlay} style={{ zIndex: 100000 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <motion.div className={styles.glassCard} initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}>
                        <div className={styles.modalHeader}>
                            <h2>Fill Template Details</h2>
                            <button className={styles.btnIcon} onClick={() => setVariableModalOpen(false)}><span className="material-icons-round">close</span></button>
                        </div>
                        <div className={styles.scrollableContent}>
                            {pendingVariables.map((v, index) => {
                                const isDropdown = v.startsWith('dropdown_');

                                if (isDropdown) {
                                    const parts = v.split('_');
                                    const labelName = parts[1] || 'Select Option';
                                    const options = parts.slice(2);

                                    return (
                                        <div key={v} className={styles.inputGroup}>
                                            <label style={{ textTransform: 'capitalize' }}>{labelName.replace(/-/g, ' ')}</label>
                                            <select 
                                                value={variableValues[v]} 
                                                onChange={e => setVariableValues({...variableValues, [v]: e.target.value})} 
                                            >
                                                {options.map((opt, i) => (
                                                    <option key={i} value={opt}>{opt.replace(/-/g, ' ')}</option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                }

                                return (
                                    <div key={v} className={styles.inputGroup}>
                                        <label style={{ textTransform: 'capitalize' }}>{v.replace(/_/g, ' ')}</label>
                                        <input 
                                            type="text" 
                                            value={variableValues[v]} 
                                            onChange={e => setVariableValues({...variableValues, [v]: e.target.value})} 
                                            placeholder={`Enter ${v}...`} 
                                            autoFocus={index === 0}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
                            <button className={styles.btnSecondary} onClick={() => setVariableModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                            <button className={styles.btnPrimary} onClick={executeVariableCopy} style={{ flex: 1.5 }}>
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>content_copy</span> Copy Email
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* CUSTOM CONFIRMATION DIALOG */}
        <AnimatePresence>
            {confirmDialog.isOpen && (
                <motion.div className={styles.modalOverlay} style={{ zIndex: 100000 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <motion.div className={styles.confirmDialog} initial={{ scale: 0.9, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 10 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
                        <span className={`material-icons-round ${styles.confirmIcon}`}>warning</span>
                        <h3>{confirmDialog.title}</h3>
                        <p>{confirmDialog.message}</p>
                        <div className={styles.confirmActions}>
                            <button className={styles.btnSecondary} onClick={() => setConfirmDialog({ isOpen: false })}>Cancel</button>
                            <button className={`${styles.btnPrimary} ${styles.btnDanger}`} onClick={confirmDialog.onConfirm}>Delete</button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* AI EMAIL GENERATOR MODAL */}
        <AnimatePresence>
            {aiModalOpen && (
                <motion.div className={styles.modalOverlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <motion.div className={`${styles.glassCard} ${styles.glassCardLarge}`} style={{ padding: '0', overflow: 'hidden' }} initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}>
                        
                        <div style={{ padding: '32px' }}>
                            <div className={styles.aiModalHeader}>
                                <h2 className={styles.aiGradientText}>
                                    <span className="material-icons-round" style={{ marginRight: '8px' }}>auto_awesome</span> 
                                    AI Dispatcher Draft
                                </h2>
                                <button className={styles.btnIcon} onClick={() => setAiModalOpen(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            
                            <div className={styles.scrollableContentLarge} style={{ paddingRight: '0' }}>
                                <div className={styles.inputGroup} style={{ marginBottom: '24px' }}>
                                    <label style={{ color: 'var(--text-main)', fontSize: '0.9rem', marginBottom: '10px' }}>Your Rough Draft</label>
                                    <textarea 
                                        className={styles.aiTextArea} 
                                        rows={4} 
                                        value={aiInput} 
                                        onChange={(e) => setAiInput(e.target.value)} 
                                        placeholder="Type your quick notes here... (e.g. driver empty at 0800, need load back to chicago by friday)"
                                    />
                                </div>

                                <button className={styles.aiGenerateBtn} onClick={handleAiRephrase} disabled={isAiLoading || !aiInput.trim()}>
                                    {isAiLoading ? <span className="material-icons-round" style={{ animation: 'spin 1s linear infinite' }}>autorenew</span> : <span className="material-icons-round">magic_button</span>}
                                    {isAiLoading ? "Processing..." : "Rephrase Professionally"}
                                </button>

                                {aiOutput && (
                                    <motion.div className={styles.inputGroup} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                                        <label style={{ color: 'var(--text-main)', fontSize: '0.9rem', marginBottom: '10px' }}>AI Professional Output</label>
                                        <textarea 
                                            className={styles.aiTextArea} 
                                            rows={6} 
                                            value={aiOutput} 
                                            onChange={(e) => setAiOutput(e.target.value)} 
                                        />
                                    </motion.div>
                                )}
                            </div>
                        </div>
                        
                        <div className={styles.aiActionRow}>
                            <button className={`${styles.aiActionBtn} ${styles.aiBtnCancel}`} onClick={() => setAiModalOpen(false)}>
                                Cancel
                            </button>
                            <button 
                                className={`${styles.aiActionBtn} ${styles.aiBtnCopy}`} 
                                onClick={() => { navigator.clipboard.writeText(aiOutput); toast.success("Text copied!"); }} 
                                disabled={!aiOutput}
                            >
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>content_copy</span> Copy Text
                            </button>
                            <button className={`${styles.aiActionBtn} ${styles.aiBtnUse}`} onClick={useAiOutputInCompose} disabled={!aiOutput}>
                                <span className="material-icons-round" style={{ fontSize: '18px' }}>email</span> Use in Template
                            </button>
                        </div>

                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>

        <div className={styles.pageWrapper}>
            <div className={styles.container}>
                <div className={styles.header}>
                    <h1>Email Signatures</h1>
                    <div className={styles.headerActions}>
                        
                        <button className={styles.btnAiMagic} onClick={() => setAiModalOpen(true)}>
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>auto_awesome</span> Generative AI
                        </button>
                        
                        <button className={styles.btnPrimary} onClick={openGlobalComposeModal}>
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>add</span> Compose
                        </button>
                        <select className={styles.profileSelect} value={activeProfileId || ""} onChange={(e) => { setActiveProfileId(e.target.value); localStorage.setItem('active_profile_id', e.target.value); }}>
                            {profiles.map(p => <option key={p.id} value={p.id}>{p.profileName}</option>)}
                        </select>
                        <button className={styles.btnIcon} onClick={() => openProfileModal(activeProfile)} title="Edit Profile Details">
                            <span className="material-icons-round" style={{ fontSize: '18px' }}>manage_accounts</span>
                        </button>
                    </div>
                </div>

                <motion.div className={styles.templatesGrid} layout>
                    {/* Fixed Templates */}
                    {['sig-1', 'sig-2', 'sig-3'].map((sigId, i) => {
                        const titles = ["General Inquiry", "Reefer Inquiry", "Standard Signature"];
                        const icons = ["contact_mail", "ac_unit", "badge"];
                        const html = applyProfileDataToHTML(DEFAULT_CORE_SIGS[sigId], activeProfile);
                        return (
                            <motion.div 
                                key={sigId} className={styles.templateCard} layout 
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                                onPointerLeave={handlePreviewLeave}
                            >
                                <div className={styles.cardTitle}>
                                    <div className={styles.cardTitleLeft}>
                                        <span className="material-icons-round" style={{ color: 'var(--ios-blue)' }}>{icons[i]}</span> {titles[i]}
                                    </div>
                                </div>
                                <div 
                                    className={styles.previewPane}
                                    onPointerEnter={(e) => handlePreviewHover(e, html)}
                                    onPointerMove={handlePreviewMove}
                                    onPointerLeave={handlePreviewLeave}
                                >
                                    <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: html }}></div>
                                    <div className={styles.ellipsisFade}>. . .</div>
                                </div>
                                <div className={styles.actionRow}>
                                    <button className={styles.btnPrimary} style={{ width: '100%' }} onClick={() => handleInitiateCopy(html)}>
                                        <span className="material-icons-round">content_copy</span> Copy Signature
                                    </button>
                                </div>
                            </motion.div>
                        );
                    })}

                    {/* Custom Templates */}
                    {customTemplates.filter(t => t.profileId === activeProfileId || !t.profileId).map((tpl, i) => {
                        const combinedHtml = applyProfileDataToHTML(tpl.bodyHTML + DEFAULT_CORE_SIGS[tpl.signatureType], activeProfile);
                        return (
                            <motion.div 
                                key={tpl.id} className={styles.templateCard} layout 
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (i + 3) * 0.05 }}
                                onPointerLeave={handlePreviewLeave}
                            >
                                <div className={styles.cardTitle}>
                                    <div className={styles.cardTitleLeft}>
                                        <span className="material-icons-round" style={{ color: tpl.iconColor || 'var(--ios-blue)' }}>{tpl.icon || 'mark_email_read'}</span>
                                        {tpl.name}
                                    </div>
                                    <button className={styles.btnIconSmall} onClick={() => requestDeleteTemplate(tpl.id)}>
                                        <span className="material-icons-round" style={{ fontSize: '16px' }}>delete</span>
                                    </button>
                                </div>
                                <div 
                                    className={styles.previewPane}
                                    onPointerEnter={(e) => handlePreviewHover(e, combinedHtml)}
                                    onPointerMove={handlePreviewMove}
                                    onPointerLeave={handlePreviewLeave}
                                >
                                    <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: combinedHtml }}></div>
                                    <div className={styles.ellipsisFade}>. . .</div>
                                </div>
                                <div className={styles.actionRow}>
                                    <button className={styles.btnPrimary} style={{ flex: 2 }} onClick={() => handleInitiateCopy(combinedHtml)}>
                                        <span className="material-icons-round">content_copy</span> Copy
                                    </button>
                                    <button className={styles.btnSecondary} style={{ flex: 1 }} onClick={() => editCustomTemplate(tpl.id)}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>edit</span>
                                    </button>
                                </div>
                            </motion.div>
                        )
                    })}
                </motion.div>
            </div>

            {/* PROFILE MODAL */}
            <AnimatePresence>
                {profileModalOpen && (
                    <motion.div className={styles.modalOverlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <motion.div className={styles.glassCard} initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}>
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
                                    <input type="text" value={profForm.company} onChange={e => setProfForm({...profForm, company: e.target.value})} placeholder="e.g. XX INC" />
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
                                <button className={styles.btnSecondary} onClick={() => setProfileModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                                <button className={styles.btnPrimary} onClick={saveProfile} style={{ flex: 1 }}>Save Profile</button>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                <button className={styles.btnSecondary} onClick={createNewProfile} style={{ flex: 1 }}><span className="material-icons-round" style={{ fontSize: '16px' }}>add</span> New Profile</button>
                                {profiles.length > 1 && (
                                    <button className={`${styles.btnSecondary} ${styles.btnDanger}`} onClick={requestDeleteProfile} style={{ flex: 1 }}>
                                        <span className="material-icons-round" style={{ fontSize: '16px' }}>delete</span> Delete
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* COMPOSE CUSTOM EMAIL MODAL */}
            <AnimatePresence>
                {composeModalOpen && !allIconsModal && (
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
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', marginLeft: '4px' }}>
                                            <label style={{ margin: 0 }}>Select Icon</label>
                                            <button className={styles.textBtn} onClick={() => setAllIconsModal(true)}>View All Icons</button>
                                        </div>
                                        <input type="text" className={styles.iconSearch} placeholder="Search icons (e.g. truck, money, fast)..." value={iconSearch} onChange={e => setIconSearch(e.target.value)} />
                                        <div className={styles.iconGrid}>
                                            {filteredIcons.slice(0, 15).map(iconObj => (
                                                <div key={iconObj.id} className={`${styles.iconOption} ${composeIcon === iconObj.id ? styles.iconOptionActive : ''}`} onClick={() => setComposeIcon(iconObj.id)} style={composeIcon === iconObj.id ? { backgroundColor: composeIconColor } : {}}>
                                                    <span className="material-icons-round">{iconObj.id}</span>
                                                </div>
                                            ))}
                                            {filteredIcons.length === 0 && <span style={{ padding: '10px', color: 'var(--text-secondary)' }}>No icons found</span>}
                                        </div>
                                    </div>
                                    <div className={styles.inputGroup} style={{ width: '120px', marginBottom: 0 }}>
                                        <label>Color</label>
                                        <div className={styles.colorGrid}>
                                            {ICON_COLORS.map(color => (
                                                <div key={color} className={`${styles.colorDot} ${composeIconColor === color ? styles.colorDotActive : ''}`} style={{ backgroundColor: color }} onClick={() => setComposeIconColor(color)} />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className={styles.inputGroup}>
                                    {/* Safely escaped instruction text to prevent crash */}
                                    <label>Email Body (Use {"$"}{"{variable}"} for dynamic inputs)</label>
                                    
                                    {/* FIX 2: Removed overflow: hidden so Jodit formatting dropdowns pop out perfectly */}
                                    <div style={{ color: '#0F172A', background: 'var(--bg-glass)', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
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
                                <button className={styles.btnPrimary} onClick={() => { handleInitiateCopy(applyProfileDataToHTML(composeContent + DEFAULT_CORE_SIGS[selectedSig], activeProfile)); setComposeModalOpen(false); }} style={{ flex: 1.5 }}>
                                    <span className="material-icons-round" style={{ fontSize: '18px' }}>content_copy</span> Copy Full Email
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* FULL ICON BROWSER MODAL */}
            <AnimatePresence>
                {allIconsModal && (
                    <motion.div className={styles.modalOverlay} style={{ zIndex: 10000 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <motion.div className={`${styles.glassCard} ${styles.glassCardLarge}`} initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}>
                            <div className={styles.modalHeader}>
                                <h2>All Icons</h2>
                                <button className={styles.btnIcon} onClick={() => setAllIconsModal(false)}><span className="material-icons-round">close</span></button>
                            </div>
                            <div className={styles.scrollableContentLarge}>
                                <div className={styles.iconGrid} style={{ maxHeight: 'none', padding: '16px' }}>
                                    {ICON_DATA.map(iconObj => (
                                        <div key={iconObj.id} className={`${styles.iconOption} ${composeIcon === iconObj.id ? styles.iconOptionActive : ''}`} onClick={() => { setComposeIcon(iconObj.id); setAllIconsModal(false); }} style={composeIcon === iconObj.id ? { backgroundColor: composeIconColor } : {}}>
                                            <span className="material-icons-round">{iconObj.id}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
        </>
    );
}
