// Register GSAP ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

document.addEventListener("DOMContentLoaded", () => {
    initThreeJS();
    initNavbar();
    initAnimations();
    initResumeModal();
    initContactForm();
});

/* ==========================================================================
   THREE.JS 3D CONSTELLATION BACKGROUND
   ========================================================================== */
let scene, camera, renderer, particles, lines;
let particleData = [];
let mouseX = 0, mouseY = 0;
let targetMouseX = 0, targetMouseY = 0;
const maxParticles = 100;
const r = 800; // boundary radius
const minDistance = 120; // connection distance

function initThreeJS() {
    const canvas = document.getElementById("bg-canvas");
    if (!canvas) return;

    // 1. Scene & Camera Setup
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050811, 0.0015);

    camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 1, 4000);
    camera.position.z = 700;

    // 2. Group for rotation
    const group = new THREE.Group();
    scene.add(group);

    // Helper lights
    const ambientLight = new THREE.AmbientLight(0x3b82f6, 0.3);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0x8b5cf6, 0.8);
    dirLight.position.set(1, 1, 1).normalize();
    scene.add(dirLight);

    // 3. Particle System Instantiation
    const segments = maxParticles * maxParticles;
    const positions = new Float32Array(maxParticles * 3);
    const colors = new Float32Array(maxParticles * 3);
    
    // Create random 3D points
    for (let i = 0; i < maxParticles; i++) {
        const x = Math.random() * r - r / 2;
        const y = Math.random() * r - r / 2;
        const z = Math.random() * r - r / 2;

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        // Give each particle custom speeds
        particleData.push({
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 1.5,
                (Math.random() - 0.5) * 1.5,
                (Math.random() - 0.5) * 1.5
            ),
            numConnections: 0
        });
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));

    // Particle texture/material
    const particleMaterial = new THREE.PointsMaterial({
        color: 0x3b82f6,
        size: 4,
        blending: THREE.AdditiveBlending,
        transparent: true,
        sizeAttenuation: true,
        opacity: 0.8
    });

    particles = new THREE.Points(particleGeometry, particleMaterial);
    group.add(particles);

    // 4. Line Segment Instantiation
    const linePositions = new Float32Array(segments * 3);
    const lineColors = new Float32Array(segments * 3);

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3).setUsage(THREE.DynamicDrawUsage));

    const lineMaterial = new THREE.LineBasicMaterial({
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.4
    });

    lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    group.add(lines);

    // 5. Renderer Setup
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x050811, 1);

    // 6. Event Listeners
    window.addEventListener("resize", onWindowResize);
    window.addEventListener("mousemove", onMouseMove);

    // 7. Animation Loop
    function animate() {
        requestAnimationFrame(animate);
        render();
    }

    function render() {
        const positions = particles.geometry.attributes.position.array;
        const linePositions = lines.geometry.attributes.position.array;
        const lineColors = lines.geometry.attributes.position.array;

        let vertexIndex = 0;
        let colorIndex = 0;
        let numConnected = 0;

        // Reset connection counter
        for (let i = 0; i < maxParticles; i++) {
            particleData[i].numConnections = 0;
        }

        // Update positions & find connections
        for (let i = 0; i < maxParticles; i++) {
            // Get position
            let x = positions[i * 3];
            let y = positions[i * 3 + 1];
            let z = positions[i * 3 + 2];

            // Apply drift
            x += particleData[i].velocity.x;
            y += particleData[i].velocity.y;
            z += particleData[i].velocity.z;

            // Bounce on boundaries
            if (x < -r / 2 || x > r / 2) particleData[i].velocity.x = -particleData[i].velocity.x;
            if (y < -r / 2 || y > r / 2) particleData[i].velocity.y = -particleData[i].velocity.y;
            if (z < -r / 2 || z > r / 2) particleData[i].velocity.z = -particleData[i].velocity.z;

            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;

            // Check proximity to other points
            for (let j = i + 1; j < maxParticles; j++) {
                const dx = x - positions[j * 3];
                const dy = y - positions[j * 3 + 1];
                const dz = z - positions[j * 3 + 2];
                const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

                if (dist < minDistance) {
                    particleData[i].numConnections++;
                    particleData[j].numConnections++;

                    // Write connecting line coordinates
                    linePositions[vertexIndex++] = x;
                    linePositions[vertexIndex++] = y;
                    linePositions[vertexIndex++] = z;

                    linePositions[vertexIndex++] = positions[j * 3];
                    linePositions[vertexIndex++] = positions[j * 3 + 1];
                    linePositions[vertexIndex++] = positions[j * 3 + 2];

                    numConnected++;
                }
            }
        }

        // Trigger updates in buffer geometry
        particles.geometry.attributes.position.needsUpdate = true;
        lines.geometry.attributes.position.needsUpdate = true;
        lines.geometry.setDrawRange(0, numConnected * 2);

        // Slow scene rotation
        group.rotation.y += 0.0012;
        group.rotation.x += 0.0006;

        // Smooth camera drift based on mouse coordinates (lerp)
        mouseX += (targetMouseX - mouseX) * 0.05;
        mouseY += (targetMouseY - mouseY) * 0.05;
        
        // Add vertical drift from scrolling
        const scrollOffset = window.scrollY * 0.25;
        camera.position.x = mouseX * 0.4;
        camera.position.y = -mouseY * 0.4 - scrollOffset;
        camera.position.z = 700 + window.scrollY * 0.15; // Zoom out slightly on scroll

        camera.lookAt(scene.position);
        renderer.render(scene, camera);
    }

    animate();
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function onMouseMove(event) {
    // Convert mouse coordinates to relative offset from center
    targetMouseX = (event.clientX - window.innerWidth / 2);
    targetMouseY = (event.clientY - window.innerHeight / 2);
}

/* ==========================================================================
   NAVIGATION & ACTIVE STATES
   ========================================================================== */
function initNavbar() {
    const navbar = document.getElementById("navbar");
    const mobileToggle = document.getElementById("mobile-toggle");
    const navMenu = document.getElementById("nav-menu");
    const navLinks = document.querySelectorAll(".nav-link");

    // Shrink Nav on Scroll
    window.addEventListener("scroll", () => {
        if (window.scrollY > 50) {
            navbar.classList.add("scrolled");
        } else {
            navbar.classList.remove("scrolled");
        }
    });

    // Mobile Toggle
    mobileToggle.addEventListener("click", () => {
        navMenu.classList.toggle("active");
        mobileToggle.classList.toggle("open");
    });

    // Close mobile menu when link clicked
    navLinks.forEach(link => {
        link.addEventListener("click", () => {
            navMenu.classList.remove("active");
            mobileToggle.classList.remove("open");
        });
    });

    // Intersection Observer for Active Menu Link Highlight
    const sections = document.querySelectorAll("section[id]");
    const observerOptions = {
        root: null,
        rootMargin: "-25% 0px -60% 0px", // Active when covering center area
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
   GSAP INTERACTIVE VISUAL ANIMATIONS
   ========================================================================== */
function initAnimations() {
    // 1. Initial Hero Entry
    const heroTl = gsap.timeline();
    heroTl.from("#hero-badge", { opacity: 0, y: -20, duration: 0.6, ease: "power3.out" })
          .from("#hero-title", { opacity: 0, y: 30, duration: 0.8, ease: "power3.out" }, "-=0.3")
          .from("#hero-subtitle", { opacity: 0, y: 20, duration: 0.8, ease: "power3.out" }, "-=0.5")
          .from("#hero-cta .btn", { opacity: 0, scale: 0.9, duration: 0.5, stagger: 0.15, ease: "back.out(1.5)" }, "-=0.4")
          .from("#hero-socials .social-icon-btn", { opacity: 0, y: 15, duration: 0.5, stagger: 0.1, ease: "power2.out" }, "-=0.3")
          .from("#scroll-indicator", { opacity: 0, duration: 0.5 }, "-=0.2");

    // 2. Scroll Reveal Animations using IntersectionObserver
    const revealTargets = document.querySelectorAll(".about-card, .timeline-item, .skill-card, .project-card, .cert-card, .contact-wrapper");
    
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("reveal-active");
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        rootMargin: "0px 0px -10% 0px",
        threshold: 0.05
    });

    revealTargets.forEach(target => {
        revealObserver.observe(target);
    });

    // 3. Achievements Numeric Counter Animation using IntersectionObserver
    const counters = document.querySelectorAll(".counter");
    if (counters.length > 0) {
        const achObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    counters.forEach(counter => {
                        const target = parseInt(counter.getAttribute("data-target"));
                        gsap.to(counter, {
                            innerText: target,
                            duration: 2,
                            snap: { innerText: 1 },
                            ease: "power2.out",
                            onUpdate: function () {
                                if (target === 2100 || target === 2000) {
                                    counter.innerHTML = Math.ceil(this.targets()[0].innerText) + "+";
                                } else {
                                    counter.innerHTML = Math.ceil(this.targets()[0].innerText);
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
   RESUME PREVIEW & PRINT CONTROLLERS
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
        document.body.style.overflow = "hidden"; // Prevent background scroll
    };

    const closeModal = () => {
        backdrop.classList.remove("show");
        document.body.style.overflow = "";
    };

    btnOpen.addEventListener("click", openModal);
    if (btnHeroOpen) btnHeroOpen.addEventListener("click", openModal);
    btnClose.addEventListener("click", closeModal);

    // Close when clicking outside of the modal window
    backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
            closeModal();
        }
    });

    // ESC key closes modal
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && backdrop.classList.contains("show")) {
            closeModal();
        }
    });

    // Print Button Action
    btnPrint.addEventListener("click", () => {
        window.print();
    });
}

/* ==========================================================================
   CONTACT FORM HANDLER & TOAST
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

        // Perform mock API request validation
        if (name && email && message) {
            // Display toast
            toastMsg.innerText = `Thank you, ${name}! Your message was sent successfully.`;
            toast.classList.add("show");
            
            // Clear input fields
            form.reset();

            // Hide Toast
            setTimeout(() => {
                toast.classList.remove("show");
            }, 4000);
        }
    });
}
