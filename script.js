/* ==========================================================================
   Mohamed Adel Elwakil — Portfolio Interactivity & Firebase Publisher
   Security model:
   - Zero hardcoded usernames, passwords, or hashes in client-side code.
   - Authentication uses Firebase Authentication (Email/Password & Google).
   - Authorization & schema validation are enforced server-side by Cloud
     Firestore Security Rules (firestore.rules).
   ========================================================================== */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    signOut
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
    getFirestore,
    collection,
    addDoc,
    deleteDoc,
    doc,
    query,
    orderBy,
    onSnapshot,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

// Enable CSS scroll-reveal animations progressively
document.documentElement.classList.add('js-enabled');

// Firebase Web App Configuration (public project identifiers; access is governed by Firestore Security Rules)
const firebaseConfig = {
    apiKey: 'AIzaSyBbGM2kVfpyMNYcvGETAJ489TaP7-tWB18',
    authDomain: 'my-portfolio-6364a.firebaseapp.com',
    projectId: 'my-portfolio-6364a',
    storageBucket: 'my-portfolio-6364a.firebasestorage.app',
    messagingSenderId: '406379019023',
    appId: '1:406379019023:web:90a0cac39af7e2ad22dc7a',
    measurementId: 'G-M536Y6KP0G'
};

const ADMIN_UID = '75bMeufvcBhcqyA2WpV2B4xpsom1';
const ADMIN_GOOGLE_EMAIL = 'mohmedelwakil993@gmail.com';
const USERNAME_AUTH_DOMAIN = 'admin.portfolio.local';
const DEFAULT_PROJECT_IMAGE = './assets/banner.png';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- DOM References ---
const navbar = document.querySelector('.navbar');
const navToggle = document.getElementById('nav-toggle');
const primaryNav = document.getElementById('primary-nav');
const scrollProgress = document.querySelector('.scroll-progress');

const filterButtons = document.querySelectorAll('.filter-btn');
const projectGrid = document.getElementById('project-grid');
const skillsGrid = document.querySelector('.skills-grid');
const aboutParagraph = document.querySelector('.about p');

const openAdminBtn = document.getElementById('open-admin-btn');
const openAdminLabel = document.getElementById('open-admin-label');
const adminStatusDot = document.getElementById('admin-status-dot');
const sectionPublishBtn = document.getElementById('section-publish-btn');

const loginDialog = document.getElementById('admin-login-dialog');
const loginForm = document.getElementById('admin-login-form');
const loginError = document.getElementById('login-error');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const googleSigninBtn = document.getElementById('google-signin-btn');

const publishDialog = document.getElementById('publish-project-dialog');
const publishForm = document.getElementById('publish-project-form');
const publishError = document.getElementById('publish-error');
const publishSubmitBtn = document.getElementById('publish-submit-btn');
const signedInUserLabel = document.getElementById('signed-in-user-label');
const signoutBtn = document.getElementById('admin-signout-btn');

const toastEl = document.getElementById('toast-notification');

let currentUser = null;
let activeFilter = 'all';
let cloudProjects = [];
let toastTimer = null;

// --- Toast Helper ---
function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastEl.classList.remove('is-visible');
    }, 3600);
}

// --- Scroll Reveal (IntersectionObserver) ---
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const revealObserver = new IntersectionObserver(
    (entries, observer) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    },
    { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
);

function observeRevealElements(root = document) {
    const items = root.querySelectorAll('[data-reveal]:not(.is-visible)');
    items.forEach((el, index) => {
        if (!prefersReducedMotion.matches && el.classList.contains('project-card')) {
            el.style.transitionDelay = `${Math.min(index * 60, 240)}ms`;
        }
        revealObserver.observe(el);
    });
}

observeRevealElements();

// --- Sticky Navbar & Scroll Progress Fallback ---
const supportsScrollTimeline =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-timeline: scroll()');

function handleScroll() {
    if (navbar) {
        navbar.classList.toggle('scrolled', window.scrollY > 16);
    }
    if (!supportsScrollTimeline && scrollProgress && !prefersReducedMotion.matches) {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = docHeight > 0 ? Math.min(Math.max(window.scrollY / docHeight, 0), 1) : 0;
        scrollProgress.style.transform = `scaleX(${ratio})`;
    }
}

window.addEventListener('scroll', handleScroll, { passive: true });
handleScroll();

// --- Accessible Mobile Navigation Toggle ---
function setMobileNavOpen(isOpen) {
    if (!navToggle || !primaryNav) return;
    navToggle.setAttribute('aria-expanded', String(isOpen));
    primaryNav.classList.toggle('is-open', isOpen);
}

if (navToggle && primaryNav) {
    navToggle.addEventListener('click', () => {
        const expanded = navToggle.getAttribute('aria-expanded') === 'true';
        setMobileNavOpen(!expanded);
    });

    primaryNav.querySelectorAll('a, button').forEach((item) => {
        item.addEventListener('click', () => setMobileNavOpen(false));
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
            setMobileNavOpen(false);
            navToggle.focus();
        }
    });
}

// --- Native <dialog> Helpers & closedby="any" Fallback ---
if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (event, dialog) => {
        const rect = dialog.getBoundingClientRect();
        return (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
        );
    };

    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (event) => {
            pressedOutside = isOutsideDialog(event, dialog);
        });
        dialog.addEventListener('pointerup', (event) => {
            if (pressedOutside && isOutsideDialog(event, dialog)) {
                dialog.close();
            }
        });
    });
}

document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-close-dialog');
        const dialog = targetId ? document.getElementById(targetId) : null;
        if (dialog && dialog.open) {
            dialog.close();
            dialog.returnValue = '';
        }
    });
});

[loginDialog, publishDialog].forEach((dialog) => {
    if (!dialog) return;
    dialog.addEventListener('close', () => {
        dialog.returnValue = '';
    });
});

// --- Category Filtering ---
function applyFilter(category) {
    activeFilter = category;
    filterButtons.forEach((btn) => {
        const isMatch = btn.dataset.filter === category;
        btn.classList.toggle('active', isMatch);
        btn.setAttribute('aria-pressed', String(isMatch));
    });

    if (!projectGrid) return;
    projectGrid.querySelectorAll('.project-card').forEach((card) => {
        const cardCategory = (card.dataset.category || 'other').toLowerCase();
        const shouldShow = category === 'all' || cardCategory === category;
        card.hidden = !shouldShow;
    });
}

filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        applyFilter(btn.dataset.filter || 'all');
    });
});

// --- URL Sanitizer (Prevents javascript: / unsafe schemes) ---
function sanitizeUrl(rawUrl, fallback = '') {
    if (!rawUrl || typeof rawUrl !== 'string') return fallback;
    const trimmed = rawUrl.trim();
    if (!trimmed) return fallback;

    if (
        trimmed.startsWith('./') ||
        trimmed.startsWith('assets/') ||
        /^[a-zA-Z0-9._-]+\.(html|png|jpg|jpeg|webp|svg)$/i.test(trimmed)
    ) {
        return trimmed;
    }

    try {
        const parsed = new URL(trimmed, window.location.origin);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.href;
        }
    } catch {
        return fallback;
    }
    return fallback;
}

// --- Render Cloud Firestore Projects Safely ---
function isAdminUser(user) {
    if (!user) return false;
    if (user.uid === ADMIN_UID) return true;
    return Boolean(user.email && user.email.toLowerCase() === ADMIN_GOOGLE_EMAIL);
}

function formatAdminIdentity(user) {
    if (!user) return '';
    if (user.displayName) return user.displayName;
    if (user.email && user.email.endsWith(`@${USERNAME_AUTH_DOMAIN}`)) {
        return user.email.slice(0, -(USERNAME_AUTH_DOMAIN.length + 1));
    }
    return user.email || 'Admin';
}

function formatCategoryLabel(category) {
    const labels = {
        web: 'Web',
        mobile: 'Mobile',
        security: 'Security',
        networking: 'Networking',
        games: 'Games',
        other: 'Project'
    };
    return labels[category] || 'Project';
}

function buildCloudProjectCard(project) {
    const article = document.createElement('article');
    const category = (project.category || 'other').toLowerCase();
    article.className = 'project-card is-visible';
    article.dataset.category = category;
    article.dataset.cloudProject = project.id;

    // Image header
    const imgWrapper = document.createElement('div');
    imgWrapper.className = 'project-img-placeholder';

    const catBadge = document.createElement('span');
    catBadge.className = 'category-badge';
    catBadge.textContent = formatCategoryLabel(category);
    imgWrapper.appendChild(catBadge);

    const img = document.createElement('img');
    img.src = sanitizeUrl(project.imageUrl, DEFAULT_PROJECT_IMAGE);
    img.alt = `${project.title || 'Portfolio project'} preview`;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
        if (img.src !== new URL(DEFAULT_PROJECT_IMAGE, window.location.href).href) {
            img.src = DEFAULT_PROJECT_IMAGE;
        }
    });
    imgWrapper.appendChild(img);

    // Body info
    const info = document.createElement('div');
    info.className = 'project-info';

    const titleEl = document.createElement('h4');
    titleEl.textContent = project.title || 'Untitled Project';
    info.appendChild(titleEl);

    const descEl = document.createElement('p');
    descEl.textContent = project.description || '';
    info.appendChild(descEl);

    if (Array.isArray(project.techStack) && project.techStack.length > 0) {
        const tagsWrap = document.createElement('div');
        tagsWrap.className = 'tech-tags';
        project.techStack.slice(0, 8).forEach((tag) => {
            if (typeof tag === 'string' && tag.trim()) {
                const span = document.createElement('span');
                span.textContent = tag.trim();
                tagsWrap.appendChild(span);
            }
        });
        if (tagsWrap.childElementCount > 0) {
            info.appendChild(tagsWrap);
        }
    }

    const footer = document.createElement('div');
    footer.className = 'project-card-footer';

    const safeLink = sanitizeUrl(project.projectUrl, '');
    if (safeLink) {
        const link = document.createElement('a');
        link.className = 'project-link';
        link.href = safeLink;
        if (/^https?:\/\//i.test(safeLink)) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        link.textContent = 'View Project ';
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '→';
        link.appendChild(arrow);
        footer.appendChild(link);
    } else {
        const statusSpan = document.createElement('span');
        statusSpan.className = 'project-link';
        statusSpan.textContent = 'Published';
        footer.appendChild(statusSpan);
    }

    if (isAdminUser(currentUser)) {
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'delete-project-btn';
        deleteBtn.setAttribute('aria-label', `Delete project ${project.title || ''}`);
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => handleDeleteProject(project.id, project.title));
        footer.appendChild(deleteBtn);
    }

    info.appendChild(footer);
    article.appendChild(imgWrapper);
    article.appendChild(info);

    const shouldShow = activeFilter === 'all' || category === activeFilter;
    article.hidden = !shouldShow;

    return article;
}

function renderCloudProjects() {
    if (!projectGrid || cloudProjects.length === 0) return;

    const sorted = [...cloudProjects].sort((a, b) => {
        const orderA = typeof a.order === 'number' ? a.order : 0;
        const orderB = typeof b.order === 'number' ? b.order : 0;
        if (orderA !== orderB) return orderA - orderB;
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
    });

    const fragment = document.createDocumentFragment();
    sorted.forEach((project) => {
        fragment.appendChild(buildCloudProjectCard(project));
    });
    projectGrid.replaceChildren(fragment);
}

// --- Render Cloud Firestore Skills Safely ---
const SKILL_ICON_PATHS = {
    code: '<polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline>',
    server: '<rect x="2" y="3" width="20" height="6" rx="2"></rect><rect x="2" y="15" width="20" height="6" rx="2"></rect><line x1="6" y1="6" x2="6.01" y2="6"></line><line x1="6" y1="18" x2="6.01" y2="18"></line>',
    mobile: '<rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>'
};

function buildSkillCard(skill, index) {
    const article = document.createElement('article');
    article.className = `skill-card is-visible${skill.isWide ? ' skill-card-wide' : ''}`;
    const headingId = `skill-cloud-${index}`;
    article.setAttribute('aria-labelledby', headingId);

    const header = document.createElement('div');
    header.className = 'skill-card-header';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'skill-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML = SKILL_ICON_PATHS[skill.iconKey] || SKILL_ICON_PATHS.code;
    iconWrap.appendChild(svg);

    const h4 = document.createElement('h4');
    h4.id = headingId;
    h4.textContent = skill.title || 'Skill Category';

    header.appendChild(iconWrap);
    header.appendChild(h4);

    const ul = document.createElement('ul');
    ul.className = `skill-list${skill.isWide ? ' skill-list-columns' : ''}`;
    if (Array.isArray(skill.items)) {
        skill.items.forEach((item) => {
            if (typeof item === 'string' && item.trim()) {
                const li = document.createElement('li');
                li.textContent = item.trim();
                ul.appendChild(li);
            }
        });
    }

    article.appendChild(header);
    article.appendChild(ul);
    return article;
}

// --- Firestore Real-Time Subscriptions ---
function subscribeToPortfolioContent() {
    const projectsQuery = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
    onSnapshot(
        projectsQuery,
        (snapshot) => {
            cloudProjects = snapshot.docs.map((docSnap) => ({
                id: docSnap.id,
                ...docSnap.data()
            }));
            renderCloudProjects();
        },
        (error) => {
            console.warn('Firestore projects listener notice:', error.code || error.message);
        }
    );

    if (skillsGrid) {
        const skillsQuery = query(collection(db, 'skills'), orderBy('order', 'asc'));
        onSnapshot(
            skillsQuery,
            (snapshot) => {
                if (snapshot.empty) return;
                const frag = document.createDocumentFragment();
                snapshot.docs.forEach((docSnap, idx) => {
                    frag.appendChild(buildSkillCard(docSnap.data(), idx));
                });
                skillsGrid.replaceChildren(frag);
            },
            (error) => {
                console.warn('Firestore skills listener notice:', error.code || error.message);
            }
        );
    }

    if (aboutParagraph) {
        onSnapshot(
            doc(db, 'profile', 'main'),
            (docSnap) => {
                if (!docSnap.exists()) return;
                const data = docSnap.data();
                if (data.about) aboutParagraph.textContent = data.about;
            },
            (error) => {
                console.warn('Firestore profile listener notice:', error.code || error.message);
            }
        );
    }
}

subscribeToPortfolioContent();

// --- Open Admin / Publisher Flow ---
function openPublisherOrLogin() {
    if (isAdminUser(currentUser)) {
        if (publishError) publishError.textContent = '';
        if (publishDialog && !publishDialog.open) {
            publishDialog.showModal();
        }
    } else {
        if (loginError) loginError.textContent = '';
        if (loginDialog && !loginDialog.open) {
            loginDialog.showModal();
        }
    }
}

if (openAdminBtn) openAdminBtn.addEventListener('click', openPublisherOrLogin);
if (sectionPublishBtn) sectionPublishBtn.addEventListener('click', openPublisherOrLogin);

// --- Firebase Authentication State & Handlers ---
onAuthStateChanged(auth, (user) => {
    currentUser = user;
    const adminActive = isAdminUser(user);

    if (adminStatusDot) {
        adminStatusDot.classList.toggle('is-authenticated', adminActive);
    }
    if (openAdminLabel) {
        openAdminLabel.textContent = adminActive ? 'Publish ✓' : 'Publish';
    }
    if (signedInUserLabel) {
        signedInUserLabel.textContent = adminActive ? `Signed in as ${formatAdminIdentity(user)}` : '';
    }

    if (user && !adminActive) {
        if (loginError) {
            loginError.textContent = 'This account is not authorized to publish projects.';
        }
        signOut(auth);
        return;
    }

    renderCloudProjects();
});

function mapAuthError(error) {
    const code = error?.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        return 'Invalid username or password.';
    }
    if (code === 'auth/invalid-email') {
        return 'Please enter a valid username.';
    }
    if (code === 'auth/too-many-requests') {
        return 'Too many failed attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/popup-closed-by-user') {
        return 'Google sign-in was cancelled.';
    }
    if (code === 'auth/unauthorized-domain') {
        return 'Use your username & password below, or authorize this domain in Firebase Console.';
    }
    return 'Authentication failed. Please verify your credentials.';
}

function resolveIdentifierToEmail(rawIdentifier) {
    const cleaned = rawIdentifier.trim();
    if (!cleaned) return '';
    if (cleaned.includes('@')) return cleaned;
    return `${cleaned.toLowerCase()}@${USERNAME_AUTH_DOMAIN}`;
}

if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (loginError) loginError.textContent = '';

        const rawIdentifier = document.getElementById('admin-username')?.value.trim() || '';
        const password = document.getElementById('admin-password')?.value || '';

        if (!rawIdentifier || !password) {
            if (loginError) loginError.textContent = 'Please enter both your username and password.';
            return;
        }

        const authEmail = resolveIdentifierToEmail(rawIdentifier);

        if (loginSubmitBtn) {
            loginSubmitBtn.disabled = true;
            loginSubmitBtn.textContent = 'Signing In...';
        }

        try {
            const cred = await signInWithEmailAndPassword(auth, authEmail, password);
            if (!isAdminUser(cred.user)) {
                await signOut(auth);
                if (loginError) loginError.textContent = 'Only the portfolio owner can publish projects.';
                return;
            }
            loginForm.reset();
            if (loginDialog?.open) loginDialog.close();
            showToast('Signed in as Admin.');
            if (publishDialog && !publishDialog.open) publishDialog.showModal();
        } catch (err) {
            if (loginError) loginError.textContent = mapAuthError(err);
        } finally {
            if (loginSubmitBtn) {
                loginSubmitBtn.disabled = false;
                loginSubmitBtn.textContent = 'Sign In';
            }
        }
    });
}

if (googleSigninBtn) {
    googleSigninBtn.addEventListener('click', async () => {
        if (loginError) loginError.textContent = '';
        googleSigninBtn.disabled = true;
        try {
            const provider = new GoogleAuthProvider();
            const cred = await signInWithPopup(auth, provider);
            if (!isAdminUser(cred.user)) {
                await signOut(auth);
                if (loginError) loginError.textContent = 'Only mohmedelwakil993@gmail.com is authorized.';
                return;
            }
            if (loginDialog?.open) loginDialog.close();
            showToast('Signed in with Google.');
            if (publishDialog && !publishDialog.open) publishDialog.showModal();
        } catch (err) {
            if (loginError) loginError.textContent = mapAuthError(err);
        } finally {
            googleSigninBtn.disabled = false;
        }
    });
}

if (signoutBtn) {
    signoutBtn.addEventListener('click', async () => {
        await signOut(auth);
        if (publishDialog?.open) publishDialog.close();
        showToast('Signed out.');
    });
}

// --- Publish & Delete Project Handlers ---
if (publishForm) {
    publishForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (publishError) publishError.textContent = '';

        if (!isAdminUser(currentUser)) {
            if (publishError) publishError.textContent = 'You must be signed in as admin to publish.';
            return;
        }

        const title = document.getElementById('project-title')?.value.trim() || '';
        const category = document.getElementById('project-category')?.value || 'web';
        const description = document.getElementById('project-description')?.value.trim() || '';
        const techRaw = document.getElementById('project-tech')?.value || '';
        const imageRaw = document.getElementById('project-image')?.value.trim() || '';
        const urlRaw = document.getElementById('project-url')?.value.trim() || '';

        if (!title || !description) {
            if (publishError) publishError.textContent = 'Project title and description are required.';
            return;
        }

        const techStack = techRaw
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, 8);

        const payload = {
            title: title.slice(0, 100),
            category,
            description: description.slice(0, 600),
            techStack,
            ownerUid: currentUser.uid,
            createdAt: serverTimestamp()
        };

        if (imageRaw) {
            const safeImg = sanitizeUrl(imageRaw, '');
            if (!safeImg) {
                if (publishError) publishError.textContent = 'Please enter a valid https:// URL or ./assets/... image path.';
                return;
            }
            payload.imageUrl = safeImg.slice(0, 500);
        }

        if (urlRaw) {
            const safeProjectUrl = sanitizeUrl(urlRaw, '');
            if (!safeProjectUrl) {
                if (publishError) publishError.textContent = 'Please enter a valid https:// link or relative .html page.';
                return;
            }
            payload.projectUrl = safeProjectUrl.slice(0, 500);
        }

        if (publishSubmitBtn) {
            publishSubmitBtn.disabled = true;
            publishSubmitBtn.textContent = 'Publishing...';
        }

        try {
            await addDoc(collection(db, 'projects'), payload);
            publishForm.reset();
            if (publishDialog?.open) publishDialog.close();
            applyFilter('all');
            showToast(`Published "${payload.title}" to your portfolio!`);
        } catch (err) {
            console.error('Publish failed:', err);
            if (publishError) {
                publishError.textContent = 'Failed to publish project. Check your network and permissions.';
            }
        } finally {
            if (publishSubmitBtn) {
                publishSubmitBtn.disabled = false;
                publishSubmitBtn.textContent = 'Publish to Portfolio';
            }
        }
    });
}

async function handleDeleteProject(projectId, projectTitle) {
    if (!isAdminUser(currentUser) || !projectId) return;
    try {
        await deleteDoc(doc(db, 'projects', projectId));
        showToast(`Deleted "${projectTitle || 'project'}".`);
    } catch (err) {
        console.error('Delete failed:', err);
        showToast('Could not delete project.');
    }
}
