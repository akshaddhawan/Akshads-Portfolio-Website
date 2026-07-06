// Register GSAP ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

document.addEventListener("DOMContentLoaded", () => {
    initPreloader();
    initThreeJS();
    initHero3D();
    initCustomCursor();
    initNavbar();
    initAnimations();
    initTiltCards();
    initMagneticButtons();
    initSkillBars();
    initResumeModal();
    initContactForm();
});

/* ==========================================================================
   PRELOADER
   ========================================================================== */
function initPreloader() {
    const preloader = document.getElementById("preloader");
    if (!preloader) return;
    
    window.addEventListener("load", () => {
        setTimeout(() => {
            preloader.classList.add("loaded");
        }, 1200);
    });
    
    // Fallback: remove after 4s max
    setTimeout(() => {
        preloader.classList.add("loaded");
    }, 4000);
}

/* ==========================================================================
   SIMPLEX NOISE (Inline implementation for vertex displacement)
   ========================================================================== */
class SimplexNoise {
    constructor(seed = Math.random()) {
        this.grad3 = [
            [1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],
            [1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],
            [0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]
        ];
        this.p = [];
        for (let i = 0; i < 256; i++) this.p[i] = Math.floor(seed * 256 + i) % 256;
        this.perm = [];
        for (let i = 0; i < 512; i++) this.perm[i] = this.p[i & 255];
    }
    
    dot3(g, x, y, z) { return g[0]*x + g[1]*y + g[2]*z; }
    
    noise3D(xin, yin, zin) {
        const F3 = 1.0/3.0, G3 = 1.0/6.0;
        let s = (xin+yin+zin)*F3;
        let i = Math.floor(xin+s), j = Math.floor(yin+s), k = Math.floor(zin+s);
        let t = (i+j+k)*G3;
        let X0 = i-t, Y0 = j-t, Z0 = k-t;
        let x0 = xin-X0, y0 = yin-Y0, z0 = zin-Z0;
        
        let i1,j1,k1,i2,j2,k2;
        if(x0>=y0) {
            if(y0>=z0) {i1=1;j1=0;k1=0;i2=1;j2=1;k2=0;}
            else if(x0>=z0) {i1=1;j1=0;k1=0;i2=1;j2=0;k2=1;}
            else {i1=0;j1=0;k1=1;i2=1;j2=0;k2=1;}
        } else {
            if(y0<z0) {i1=0;j1=0;k1=1;i2=0;j2=1;k2=1;}
            else if(x0<z0) {i1=0;j1=1;k1=0;i2=0;j2=1;k2=1;}
            else {i1=0;j1=1;k1=0;i2=1;j2=1;k2=0;}
        }
        
        let x1=x0-i1+G3, y1=y0-j1+G3, z1=z0-k1+G3;
        let x2=x0-i2+2*G3, y2=y0-j2+2*G3, z2=z0-k2+2*G3;
        let x3=x0-1+3*G3, y3=y0-1+3*G3, z3=z0-1+3*G3;
        
        let ii=i&255, jj=j&255, kk=k&255;
        let gi0=this.perm[ii+this.perm[jj+this.perm[kk]]]%12;
        let gi1=this.perm[ii+i1+this.perm[jj+j1+this.perm[kk+k1]]]%12;
        let gi2=this.perm[ii+i2+this.perm[jj+j2+this.perm[kk+k2]]]%12;
        let gi3=this.perm[ii+1+this.perm[jj+1+this.perm[kk+1]]]%12;
        
        let n0=0, n1=0, n2=0, n3=0;
        let t0=0.5-x0*x0-y0*y0-z0*z0;
        if(t0>=0) {t0*=t0; n0=t0*t0*this.dot3(this.grad3[gi0],x0,y0,z0);}
        let t1=0.5-x1*x1-y1*y1-z1*z1;
        if(t1>=0) {t1*=t1; n1=t1*t1*this.dot3(this.grad3[gi1],x1,y1,z1);}
        let t2=0.5-x2*x2-y2*y2-z2*z2;
        if(t2>=0) {t2*=t2; n2=t2*t2*this.dot3(this.grad3[gi2],x2,y2,z2);}
        let t3=0.5-x3*x3-y3*y3-z3*z3;
        if(t3>=0) {t3*=t3; n3=t3*t3*this.dot3(this.grad3[gi3],x3,y3,z3);}
        
        return 32*(n0+n1+n2+n3);
    }
}

const simplex = new SimplexNoise();

/* ==========================================================================
   THREE.JS - IMMERSIVE NEBULA PARTICLE BACKGROUND
   ========================================================================== */
let bgScene, bgCamera, bgRenderer, bgGroup;
let nebulaParticles, nebulaLines;
let nebulaData = [];
let bgMouseX = 0, bgMouseY = 0;
let bgTargetMouseX = 0, bgTargetMouseY = 0;

// Section color palette for scroll-driven shifts
const sectionColors = {
    blue:   { r: 0.23, g: 0.51, b: 0.96 },
    purple: { r: 0.55, g: 0.36, b: 0.96 },
    teal:   { r: 0.08, g: 0.72, b: 0.65 },
    pink:   { r: 0.93, g: 0.29, b: 0.60 },
    gold:   { r: 0.96, g: 0.62, b: 0.04 }
};

let currentBgColor = { ...sectionColors.blue };
let targetBgColor = { ...sectionColors.blue };

// Detect mobile for performance
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 768;
const PARTICLE_COUNT = isMobile ? 400 : 1500;
const CONNECTION_DIST = isMobile ? 100 : 120;
const MAX_CONNECTIONS = isMobile ? 3 : 5;
const BOUNDARY = 900;

function initThreeJS() {
    const canvas = document.getElementById("bg-canvas");
    if (!canvas) return;

    // Scene & Camera
    bgScene = new THREE.Scene();
    bgScene.fog = new THREE.FogExp2(0x030712, 0.0008);

    bgCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 5000);
    bgCamera.position.z = 800;

    // Group for rotation
    bgGroup = new THREE.Group();
    bgScene.add(bgGroup);

    // Ambient light
    const ambientLight = new THREE.AmbientLight(0x3b82f6, 0.15);
    bgScene.add(ambientLight);

    // Point lights for depth
    const pointLight1 = new THREE.PointLight(0x3b82f6, 1.2, 2000);
    pointLight1.position.set(300, 300, 300);
    bgScene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x8b5cf6, 0.8, 2000);
    pointLight2.position.set(-300, -200, 200);
    bgScene.add(pointLight2);

    // === NEBULA PARTICLE SYSTEM ===
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        // Distribute in a sphere-like volume
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const radius = Math.random() * BOUNDARY;
        
        const x = radius * Math.sin(phi) * Math.cos(theta);
        const y = radius * Math.sin(phi) * Math.sin(theta);
        const z = radius * Math.cos(phi);

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        // Randomize initial color between blue and purple
        const mix = Math.random();
        colors[i * 3] = 0.23 + mix * 0.32;
        colors[i * 3 + 1] = 0.36 + mix * 0.15;
        colors[i * 3 + 2] = 0.96;
        
        sizes[i] = Math.random() * 3 + 1;

        nebulaData.push({
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.8,
                (Math.random() - 0.5) * 0.8,
                (Math.random() - 0.5) * 0.8
            ),
            baseX: x,
            baseY: y,
            baseZ: z,
            phase: Math.random() * Math.PI * 2,
            numConnections: 0
        });
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
    particleGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const particleMaterial = new THREE.PointsMaterial({
        size: 2.5,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        sizeAttenuation: true,
        depthWrite: false
    });

    nebulaParticles = new THREE.Points(particleGeometry, particleMaterial);
    bgGroup.add(nebulaParticles);

    // === CONNECTION LINES ===
    const maxSegments = PARTICLE_COUNT * MAX_CONNECTIONS;
    const linePositions = new Float32Array(maxSegments * 6);
    const lineColors = new Float32Array(maxSegments * 6);

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3).setUsage(THREE.DynamicDrawUsage));

    const lineMaterial = new THREE.LineBasicMaterial({
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.25,
        depthWrite: false
    });

    nebulaLines = new THREE.LineSegments(lineGeometry, lineMaterial);
    bgGroup.add(nebulaLines);

    // === RENDERER ===
    bgRenderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true });
    bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    bgRenderer.setSize(window.innerWidth, window.innerHeight);
    bgRenderer.setClearColor(0x030712, 1);

    // Events
    window.addEventListener("resize", onBgResize);
    window.addEventListener("mousemove", onBgMouseMove);

    // Setup scroll-driven color changes
    setupScrollColors();

    // Animation loop
    let lastTime = 0;
    function animate(time) {
        requestAnimationFrame(animate);
        const delta = Math.min((time - lastTime) / 1000, 0.1);
        lastTime = time;
        renderBackground(delta, time * 0.001);
    }
    animate(0);
}

function setupScrollColors() {
    const sections = document.querySelectorAll("section[data-section-color]");
    
    const colorObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const colorName = entry.target.getAttribute("data-section-color");
                if (sectionColors[colorName]) {
                    targetBgColor = { ...sectionColors[colorName] };
                }
            }
        });
    }, {
        root: null,
        rootMargin: "-30% 0px -30% 0px",
        threshold: 0
    });

    sections.forEach(section => colorObserver.observe(section));
}

function renderBackground(delta, time) {
    const positions = nebulaParticles.geometry.attributes.position.array;
    const colors = nebulaParticles.geometry.attributes.color.array;
    const linePositions = nebulaLines.geometry.attributes.position.array;
    const lineColors = nebulaLines.geometry.attributes.color.array;

    // Lerp current color toward target
    currentBgColor.r += (targetBgColor.r - currentBgColor.r) * 0.02;
    currentBgColor.g += (targetBgColor.g - currentBgColor.g) * 0.02;
    currentBgColor.b += (targetBgColor.b - currentBgColor.b) * 0.02;

    let vertexIndex = 0;
    let numConnected = 0;
    
    // Reset connections
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        nebulaData[i].numConnections = 0;
    }

    // Update particles
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const d = nebulaData[i];
        let x = positions[i * 3];
        let y = positions[i * 3 + 1];
        let z = positions[i * 3 + 2];

        // Noise-based organic movement
        const noiseVal = simplex.noise3D(x * 0.002 + time * 0.3, y * 0.002, z * 0.002);
        x += d.velocity.x + noiseVal * 0.5;
        y += d.velocity.y + Math.sin(time + d.phase) * 0.3;
        z += d.velocity.z + noiseVal * 0.3;

        // Soft boundary
        const dist = Math.sqrt(x*x + y*y + z*z);
        if (dist > BOUNDARY) {
            const factor = BOUNDARY / dist * 0.99;
            x *= factor;
            y *= factor;
            z *= factor;
            d.velocity.multiplyScalar(-0.5);
        }

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        // Dynamic color based on scroll position + per-particle variation
        const colorVariation = Math.sin(time * 0.5 + d.phase) * 0.15;
        colors[i * 3] = currentBgColor.r + colorVariation;
        colors[i * 3 + 1] = currentBgColor.g + colorVariation * 0.5;
        colors[i * 3 + 2] = currentBgColor.b;

        // Connection check (limit per particle for performance)
        if (d.numConnections < MAX_CONNECTIONS && !isMobile) {
            const checkCount = Math.min(i + 20, PARTICLE_COUNT);
            for (let j = i + 1; j < checkCount; j++) {
                if (nebulaData[j].numConnections >= MAX_CONNECTIONS) continue;
                
                const dx = x - positions[j * 3];
                const dy = y - positions[j * 3 + 1];
                const dz = z - positions[j * 3 + 2];
                const sqDist = dx*dx + dy*dy + dz*dz;

                if (sqDist < CONNECTION_DIST * CONNECTION_DIST) {
                    d.numConnections++;
                    nebulaData[j].numConnections++;

                    const alpha = 1 - Math.sqrt(sqDist) / CONNECTION_DIST;

                    linePositions[vertexIndex] = x;
                    linePositions[vertexIndex + 1] = y;
                    linePositions[vertexIndex + 2] = z;
                    linePositions[vertexIndex + 3] = positions[j * 3];
                    linePositions[vertexIndex + 4] = positions[j * 3 + 1];
                    linePositions[vertexIndex + 5] = positions[j * 3 + 2];

                    lineColors[vertexIndex] = currentBgColor.r * alpha;
                    lineColors[vertexIndex + 1] = currentBgColor.g * alpha;
                    lineColors[vertexIndex + 2] = currentBgColor.b * alpha;
                    lineColors[vertexIndex + 3] = currentBgColor.r * alpha;
                    lineColors[vertexIndex + 4] = currentBgColor.g * alpha;
                    lineColors[vertexIndex + 5] = currentBgColor.b * alpha;

                    vertexIndex += 6;
                    numConnected++;
                }
            }
        }
    }

    nebulaParticles.geometry.attributes.position.needsUpdate = true;
    nebulaParticles.geometry.attributes.color.needsUpdate = true;
    nebulaLines.geometry.attributes.position.needsUpdate = true;
    nebulaLines.geometry.attributes.color.needsUpdate = true;
    nebulaLines.geometry.setDrawRange(0, numConnected * 2);

    // Slow group rotation
    bgGroup.rotation.y += 0.0008;
    bgGroup.rotation.x += 0.0003;

    // Smooth camera drift
    bgMouseX += (bgTargetMouseX - bgMouseX) * 0.04;
    bgMouseY += (bgTargetMouseY - bgMouseY) * 0.04;

    const scrollOffset = window.scrollY * 0.15;
    bgCamera.position.x = bgMouseX * 0.3;
    bgCamera.position.y = -bgMouseY * 0.3 - scrollOffset;
    bgCamera.position.z = 800 + window.scrollY * 0.1;

    bgCamera.lookAt(bgScene.position);
    bgRenderer.render(bgScene, bgCamera);
}

function onBgResize() {
    bgCamera.aspect = window.innerWidth / window.innerHeight;
    bgCamera.updateProjectionMatrix();
    bgRenderer.setSize(window.innerWidth, window.innerHeight);
}

function onBgMouseMove(event) {
    bgTargetMouseX = (event.clientX - window.innerWidth / 2);
    bgTargetMouseY = (event.clientY - window.innerHeight / 2);
}

/* ==========================================================================
   THREE.JS - HERO 3D INTERACTIVE GEOMETRY
   ========================================================================== */
let heroScene, heroCamera, heroRenderer;
let heroMesh, heroWireframe, heroGlow, heroRing, heroRing2;
let heroMouseX = 0, heroMouseY = 0;

function initHero3D() {
    const canvas = document.getElementById("hero-3d");
    if (!canvas) return;

    const container = canvas.parentElement;
    const width = container.clientWidth;
    const height = container.clientHeight;

    heroScene = new THREE.Scene();
    heroCamera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    heroCamera.position.z = 5;

    // Lights
    const ambLight = new THREE.AmbientLight(0x3b82f6, 0.3);
    heroScene.add(ambLight);

    const spotLight = new THREE.SpotLight(0x8b5cf6, 1.5, 20, Math.PI / 4, 0.5);
    spotLight.position.set(5, 5, 5);
    heroScene.add(spotLight);

    const pointLight = new THREE.PointLight(0x14b8a6, 0.8, 15);
    pointLight.position.set(-3, -2, 3);
    heroScene.add(pointLight);

    // Main icosahedron - wireframe
    const icoGeometry = new THREE.IcosahedronGeometry(2, 3);
    
    // Store original positions for morphing
    const originalPositions = icoGeometry.attributes.position.array.slice();
    icoGeometry.userData = { originalPositions };

    const wireframeMaterial = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
    });

    heroWireframe = new THREE.Mesh(icoGeometry, wireframeMaterial);
    heroScene.add(heroWireframe);

    // Inner glow sphere
    const glowGeometry = new THREE.SphereGeometry(1.2, 32, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0x8b5cf6,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
    });
    heroGlow = new THREE.Mesh(glowGeometry, glowMaterial);
    heroScene.add(heroGlow);

    // Outer ring 1
    const ringGeometry = new THREE.TorusGeometry(3, 0.015, 16, 100);
    const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.4,
    });
    heroRing = new THREE.Mesh(ringGeometry, ringMaterial);
    heroRing.rotation.x = Math.PI / 2.5;
    heroScene.add(heroRing);

    // Outer ring 2
    const ring2Geometry = new THREE.TorusGeometry(3.5, 0.01, 16, 100);
    const ring2Material = new THREE.MeshBasicMaterial({
        color: 0x8b5cf6,
        transparent: true,
        opacity: 0.25,
    });
    heroRing2 = new THREE.Mesh(ring2Geometry, ring2Material);
    heroRing2.rotation.x = Math.PI / 1.8;
    heroRing2.rotation.y = Math.PI / 4;
    heroScene.add(heroRing2);

    // Floating satellite particles
    const satCount = 30;
    const satGeometry = new THREE.BufferGeometry();
    const satPositions = new Float32Array(satCount * 3);
    for (let i = 0; i < satCount; i++) {
        const angle = (i / satCount) * Math.PI * 2;
        const radius = 2.5 + Math.random() * 1.5;
        satPositions[i * 3] = Math.cos(angle) * radius;
        satPositions[i * 3 + 1] = (Math.random() - 0.5) * 2;
        satPositions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    satGeometry.setAttribute('position', new THREE.BufferAttribute(satPositions, 3));
    
    const satMaterial = new THREE.PointsMaterial({
        color: 0x14b8a6,
        size: 0.06,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.8,
    });
    
    const satellites = new THREE.Points(satGeometry, satMaterial);
    heroScene.add(satellites);

    // Renderer
    heroRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    heroRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    heroRenderer.setSize(width, height);
    heroRenderer.setClearColor(0x000000, 0);

    // Mouse tracking for hero
    canvas.addEventListener("mousemove", (e) => {
        const rect = canvas.getBoundingClientRect();
        heroMouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        heroMouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    });

    canvas.addEventListener("mouseleave", () => {
        heroMouseX = 0;
        heroMouseY = 0;
    });

    // Resize
    const heroResizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        heroCamera.aspect = w / h;
        heroCamera.updateProjectionMatrix();
        heroRenderer.setSize(w, h);
    });
    heroResizeObserver.observe(container);

    // Animation
    function animateHero(time) {
        requestAnimationFrame(animateHero);
        const t = time * 0.001;

        // Morph icosahedron vertices with noise
        const pos = heroWireframe.geometry.attributes.position;
        const original = heroWireframe.geometry.userData.originalPositions;
        
        for (let i = 0; i < pos.count; i++) {
            const ox = original[i * 3];
            const oy = original[i * 3 + 1];
            const oz = original[i * 3 + 2];
            
            const noise = simplex.noise3D(ox * 0.5 + t * 0.4, oy * 0.5 + t * 0.3, oz * 0.5) * 0.25;
            const len = Math.sqrt(ox*ox + oy*oy + oz*oz);
            const nx = ox / len, ny = oy / len, nz = oz / len;
            
            pos.array[i * 3] = ox + nx * noise;
            pos.array[i * 3 + 1] = oy + ny * noise;
            pos.array[i * 3 + 2] = oz + nz * noise;
        }
        pos.needsUpdate = true;

        // Rotate
        heroWireframe.rotation.y += 0.003;
        heroWireframe.rotation.x += 0.001;
        heroWireframe.rotation.x += heroMouseY * 0.01;
        heroWireframe.rotation.y += heroMouseX * 0.01;

        heroGlow.rotation.y = -t * 0.2;
        heroGlow.scale.setScalar(1 + Math.sin(t * 2) * 0.05);
        heroGlow.material.opacity = 0.06 + Math.sin(t * 1.5) * 0.03;

        heroRing.rotation.z = t * 0.3;
        heroRing.rotation.x = Math.PI / 2.5 + Math.sin(t * 0.5) * 0.1;
        
        heroRing2.rotation.z = -t * 0.2;
        heroRing2.rotation.y = Math.PI / 4 + Math.cos(t * 0.3) * 0.1;

        satellites.rotation.y = t * 0.15;
        satellites.rotation.x = Math.sin(t * 0.2) * 0.1;

        // Camera slight drift toward mouse
        heroCamera.position.x += (heroMouseX * 0.5 - heroCamera.position.x) * 0.05;
        heroCamera.position.y += (-heroMouseY * 0.5 - heroCamera.position.y) * 0.05;
        heroCamera.lookAt(0, 0, 0);

        heroRenderer.render(heroScene, heroCamera);
    }
    animateHero(0);
}

/* ==========================================================================
   CUSTOM CURSOR
   ========================================================================== */
function initCustomCursor() {
    if (isMobile) return;
    
    const cursor = document.getElementById("custom-cursor");
    const follower = document.getElementById("cursor-follower");
    if (!cursor || !follower) return;

    let cursorX = 0, cursorY = 0;
    let followerX = 0, followerY = 0;

    document.addEventListener("mousemove", (e) => {
        cursorX = e.clientX;
        cursorY = e.clientY;
        cursor.style.left = cursorX + "px";
        cursor.style.top = cursorY + "px";
    });

    function animateFollower() {
        followerX += (cursorX - followerX) * 0.12;
        followerY += (cursorY - followerY) * 0.12;
        follower.style.left = followerX + "px";
        follower.style.top = followerY + "px";
        requestAnimationFrame(animateFollower);
    }
    animateFollower();

    // Hover states
    const hoverElements = document.querySelectorAll("a, button, .btn, .nav-link, .social-icon-btn, .cert-card, .achievement-link, input, textarea");
    hoverElements.forEach(el => {
        el.addEventListener("mouseenter", () => {
            cursor.classList.add("hovering");
            follower.classList.add("hovering");
        });
        el.addEventListener("mouseleave", () => {
            cursor.classList.remove("hovering");
            follower.classList.remove("hovering");
        });
    });
}

/* ==========================================================================
   NAVIGATION & ACTIVE STATES
   ========================================================================== */
function initNavbar() {
    const navbar = document.getElementById("navbar");
    const mobileToggle = document.getElementById("mobile-toggle");
    const navMenu = document.getElementById("nav-menu");
    const navLinks = document.querySelectorAll(".nav-link");

    // Shrink on scroll
    window.addEventListener("scroll", () => {
        if (window.scrollY > 50) {
            navbar.classList.add("scrolled");
        } else {
            navbar.classList.remove("scrolled");
        }
    });

    // Mobile toggle
    mobileToggle.addEventListener("click", () => {
        navMenu.classList.toggle("active");
        mobileToggle.classList.toggle("open");
    });

    // Close on link click
    navLinks.forEach(link => {
        link.addEventListener("click", () => {
            navMenu.classList.remove("active");
            mobileToggle.classList.remove("open");
        });
    });

    // Active link observer
    const sections = document.querySelectorAll("section[id]");
    const observerOptions = {
        root: null,
        rootMargin: "-25% 0px -60% 0px",
        threshold: 0
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const id = entry.target.getAttribute("id");
                navLinks.forEach(link => {
                    link.classList.remove("active-nav");
                    if (link.getAttribute("href") === `#${id}`) {
                        link.classList.add("active-nav");
                    }
                });
            }
        });
    }, observerOptions);

    sections.forEach(section => observer.observe(section));
}

/* ==========================================================================
   GSAP ANIMATIONS (Enhanced)
   ========================================================================== */
function initAnimations() {
    // Hero entrance
    const heroTl = gsap.timeline({ delay: 1.5 });
    heroTl.from("#hero-badge", { opacity: 0, y: -25, duration: 0.7, ease: "power3.out" })
          .from("#hero-title", { opacity: 0, y: 40, duration: 0.9, ease: "power3.out" }, "-=0.3")
          .from("#hero-subtitle", { opacity: 0, y: 25, duration: 0.8, ease: "power3.out" }, "-=0.5")
          .from("#hero-cta .btn", { opacity: 0, scale: 0.85, duration: 0.6, stagger: 0.15, ease: "back.out(1.7)" }, "-=0.4")
          .from("#hero-socials .social-icon-btn", { opacity: 0, y: 20, duration: 0.5, stagger: 0.08, ease: "power2.out" }, "-=0.3")
          .from(".hero-visual", { opacity: 0, scale: 0.8, duration: 1, ease: "power3.out" }, "-=0.8")
          .from("#scroll-indicator", { opacity: 0, y: 10, duration: 0.5 }, "-=0.3");

    // Scroll reveal observer
    const revealTargets = document.querySelectorAll(".about-card, .timeline-item, .skill-card, .project-card, .cert-card, .contact-wrapper, .achievement-card");
    
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("reveal-active");
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        rootMargin: "0px 0px -8% 0px",
        threshold: 0.05
    });

    revealTargets.forEach(target => revealObserver.observe(target));

    // Section title parallax
    gsap.utils.toArray(".section-title").forEach(title => {
        gsap.from(title, {
            scrollTrigger: {
                trigger: title,
                start: "top 85%",
                end: "top 50%",
                scrub: 1
            },
            y: 30,
            opacity: 0
        });
    });

    // Achievement counters
    const counters = document.querySelectorAll(".counter");
    if (counters.length > 0) {
        const achObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    counters.forEach(counter => {
                        const target = parseInt(counter.getAttribute("data-target"));
                        gsap.to(counter, {
                            innerText: target,
                            duration: 2.5,
                            snap: { innerText: 1 },
                            ease: "power2.out",
                            onUpdate: function() {
                                const val = Math.ceil(this.targets()[0].innerText);
                                if (target === 2100) {
                                    counter.innerHTML = val + "+";
                                } else {
                                    counter.innerHTML = val;
                                }
                            }
                        });
                    });
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });

        const achSection = document.getElementById("achievements");
        if (achSection) achObserver.observe(achSection);
    }
}

/* ==========================================================================
   3D TILT CARDS
   ========================================================================== */
function initTiltCards() {
    if (isMobile) return;
    
    const cards = document.querySelectorAll(".tilt-card");
    
    cards.forEach(card => {
        card.addEventListener("mousemove", (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            const rotateX = (y - centerY) / centerY * -6;
            const rotateY = (x - centerX) / centerX * 6;
            
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`;
            
            // Update glow position
            const glowX = (x / rect.width) * 100;
            const glowY = (y / rect.height) * 100;
            card.style.setProperty('--glow-x', glowX + '%');
            card.style.setProperty('--glow-y', glowY + '%');
        });
        
        card.addEventListener("mouseleave", () => {
            card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
            card.style.transition = 'transform 0.5s ease';
            setTimeout(() => { card.style.transition = ''; }, 500);
        });
        
        card.addEventListener("mouseenter", () => {
            card.style.transition = 'none';
        });
    });
}

/* ==========================================================================
   MAGNETIC BUTTONS
   ========================================================================== */
function initMagneticButtons() {
    if (isMobile) return;
    
    const magneticElements = document.querySelectorAll(".magnetic");
    
    magneticElements.forEach(el => {
        el.addEventListener("mousemove", (e) => {
            const rect = el.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            
            el.style.transform = `translate(${x * 0.2}px, ${y * 0.2}px)`;
        });
        
        el.addEventListener("mouseleave", () => {
            el.style.transform = 'translate(0, 0)';
            el.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
            setTimeout(() => { el.style.transition = ''; }, 400);
        });
        
        el.addEventListener("mouseenter", () => {
            el.style.transition = 'none';
        });

        // Ripple effect on click
        el.addEventListener("click", (e) => {
            const ripple = document.createElement("span");
            ripple.className = "ripple";
            const rect = el.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            ripple.style.width = ripple.style.height = size + "px";
            ripple.style.left = (e.clientX - rect.left - size / 2) + "px";
            ripple.style.top = (e.clientY - rect.top - size / 2) + "px";
            el.appendChild(ripple);
            setTimeout(() => ripple.remove(), 600);
        });
    });
}

/* ==========================================================================
   SKILL BARS ANIMATION
   ========================================================================== */
function initSkillBars() {
    const skillFills = document.querySelectorAll(".skill-fill[data-width]");
    
    const skillObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const fills = entry.target.querySelectorAll(".skill-fill[data-width]");
                fills.forEach((fill, index) => {
                    setTimeout(() => {
                        fill.style.width = fill.getAttribute("data-width") + "%";
                    }, index * 100);
                });
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.2 });

    const skillSection = document.getElementById("skills");
    if (skillSection) skillObserver.observe(skillSection);
}

/* ==========================================================================
   RESUME PREVIEW & PRINT
   ========================================================================== */
function initResumeModal() {
    const btnOpen = document.getElementById("btn-open-resume");
    const btnHeroOpen = document.getElementById("btn-hero-resume");
    const btnClose = document.getElementById("btn-close-resume");
    const backdrop = document.getElementById("resume-backdrop");
    const btnPrint = document.getElementById("btn-print-resume");

    if (!backdrop) return;

    const openModal = () => {
        backdrop.classList.add("show");
        document.body.style.overflow = "hidden";
    };

    const closeModal = () => {
        backdrop.classList.remove("show");
        document.body.style.overflow = "";
    };

    // btnOpen.addEventListener("click", openModal); // Now a direct download link
    if (btnHeroOpen) btnHeroOpen.addEventListener("click", openModal);
    btnClose.addEventListener("click", closeModal);

    backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
    });

    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && backdrop.classList.contains("show")) closeModal();
    });

    btnPrint.addEventListener("click", () => {
        const iframe = backdrop.querySelector("iframe");
        if (iframe) {
            try {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
            } catch (e) {
                console.error("Failed to print iframe directly:", e);
                window.print();
            }
        } else {
            window.print();
        }
    });
}

/* ==========================================================================
   CONTACT FORM HANDLER
   ========================================================================== */
function initContactForm() {
    const form = document.getElementById("contact-form");
    const toast = document.getElementById("toast-notification");
    const toastMsg = document.getElementById("toast-message");

    if (!form) return;

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        
        const name = document.getElementById("form-name").value;
        const email = document.getElementById("form-email").value;
        const message = document.getElementById("form-message").value;

        if (name && email && message) {
            toastMsg.innerText = `Thank you, ${name}! Your message was sent successfully.`;
            toast.classList.add("show");
            form.reset();
            setTimeout(() => { toast.classList.remove("show"); }, 4000);
        }
    });
}
