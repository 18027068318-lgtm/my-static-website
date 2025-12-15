// 全局变量
let scene, camera, renderer, particles, particleSystem;
let mouseX = 0, mouseY = 0;
let currentModel = 'nebula';
let particleColor = 0xff6b6b;
let scale = 1;
let spread = 1;
let rotationSpeed = 0.005;
let isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

// 手势检测相关变量
let handposeModel, video, canvas;
let previousHandDistance = 0;
let isOkGesture = false;
let previousOkRotation = 0;

// 初始化 Three.js 场景
function initScene() {
    // 创建场景
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    
    // 创建相机
    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.z = 5;
    
    // 创建渲染器
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    document.getElementById('container').appendChild(renderer.domElement);
    
    // 添加光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    
    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(0, 0, 3);
    scene.add(pointLight);
    
    // 创建粒子系统
    createParticleSystem();
    
    // 添加交互事件
    addEventListeners();
    
    // 开始动画循环
    animate();
}

// 创建粒子系统
function createParticleSystem() {
    const particleCount = 45000;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    
    // 生成粒子位置
    for (let i = 0; i < particleCount; i++) {
        const pos = getModelPosition(currentModel);
        positions[i * 3] = pos.x;
        positions[i * 3 + 1] = pos.y;
        positions[i * 3 + 2] = pos.z;
        
        // 设置颜色
        const color = new THREE.Color(particleColor);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
        
        // 设置大小
        sizes[i] = Math.random() * 0.05 + 0.01;
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    
    // 创建材质
    const material = new THREE.ShaderMaterial({
        uniforms: {
            time: { value: 0 },
            size: { value: 1.0 },
            scale: { value: scale },
            spread: { value: spread },
            glowIntensity: { value: 2.0 },
            glowSize: { value: 1.5 }
        },
        vertexShader: `
            attribute float size;
            uniform float time;
            uniform float scale;
            uniform float spread;
            varying vec3 vColor;
            
            void main() {
                vColor = color;
                vec4 mvPosition = modelViewMatrix * vec4(position * scale * spread, 1.0);
                gl_PointSize = size * (300.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            varying vec3 vColor;
            uniform float glowIntensity;
            uniform float glowSize;
            
            void main() {
                vec2 center = vec2(0.5);
                float distanceToCenter = distance(gl_PointCoord, center);
                
                // 创建核心圆形
                float coreRadius = 0.25;
                float core = 1.0 - smoothstep(0.0, coreRadius, distanceToCenter);
                
                // 创建霓虹光晕
                float glowRadius = coreRadius * glowSize;
                float glow = smoothstep(glowRadius, coreRadius, distanceToCenter);
                glow = pow(glow, 2.0) * glowIntensity;
                
                // 合并效果
                float finalAlpha = core + glow;
                
                // 添加内部渐变
                float innerGlow = 1.0 - smoothstep(0.0, coreRadius * 0.5, distanceToCenter);
                vec3 finalColor = vColor * (1.0 + innerGlow * 0.5);
                
                gl_FragColor = vec4(finalColor, finalAlpha);
            }
        `,
        transparent: true,
        vertexColors: true,
        blending: THREE.AdditiveBlending
    });
    
    // 创建粒子系统
    if (particleSystem) {
        scene.remove(particleSystem);
    }
    
    particleSystem = new THREE.Points(geometry, material);
    scene.add(particleSystem);
}

// 获取不同模型的粒子位置
function getModelPosition(modelType) {
    let x, y, z;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI;
    const r = Math.random();
    
    switch (modelType) {
        case 'nebula':
            // 星云球 - 普通球体
            x = r * Math.sin(phi) * Math.cos(theta) * 1.0;
            y = r * Math.sin(phi) * Math.sin(theta) * 1.0;
            z = r * Math.cos(phi) * 1.0;
            // 添加一些星云扰动
            x += (Math.random() - 0.5) * 0.2;
            y += (Math.random() - 0.5) * 0.2;
            z += (Math.random() - 0.5) * 0.2;
            break;
            
        case 'heart':
            // 机械心 - 爱心形状
            const t = Math.random() * Math.PI * 2;
            const s = Math.random() * 2 - 1;
            x = 16 * Math.pow(Math.sin(t), 3) * s * 0.1;
            y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s * 0.1;
            z = (Math.random() - 0.5) * 0.5;
            // 添加机械感的扰动
            x += Math.sin(t * 5) * 0.02;
            y += Math.cos(t * 5) * 0.02;
            break;
            
        case 'saturn':
            // 土星环 - 中间球体加环
            if (Math.random() > 0.7) {
                // 土星环
                const ringRadius = 1.2 + (Math.random() - 0.5) * 0.3;
                x = ringRadius * Math.cos(theta) * 1.0;
                y = (Math.random() - 0.5) * 0.2;
                z = ringRadius * Math.sin(theta) * 1.0;
            } else {
                // 土星本体
                x = r * Math.sin(phi) * Math.cos(theta) * 0.6;
                y = r * Math.sin(phi) * Math.sin(theta) * 0.6;
                z = r * Math.cos(phi) * 0.6;
            }
            break;
            
        case 'lotus':
            // 能量莲 - 莲花形状
            const petals = 8;
            const petalRadius = r * 1.0;
            const petalHeight = Math.sin(phi) * 0.3;
            const petalOffset = Math.cos(theta * petals) * 0.3;
            
            x = petalRadius * Math.sin(phi) * Math.cos(theta) + petalOffset * Math.cos(theta);
            y = petalHeight + (r * 0.5);
            z = petalRadius * Math.sin(phi) * Math.sin(theta) + petalOffset * Math.sin(theta);
            break;
            
        case 'blackhole':
            // 黑洞银河 - 螺旋形状
            const spiralArm = Math.floor(Math.random() * 3); // 3 条螺旋臂
            const spiralAngle = theta + spiralArm * (Math.PI * 2 / 3);
            const spiralRadius = r * 1.5;
            const spiralPitch = 0.5;
            
            x = spiralRadius * Math.cos(spiralAngle) * Math.exp(spiralAngle * spiralPitch / 10);
            y = (Math.random() - 0.5) * 0.3;
            z = spiralRadius * Math.sin(spiralAngle) * Math.exp(spiralAngle * spiralPitch / 10);
            break;
            
        default:
            // 默认星云球
            x = r * Math.sin(phi) * Math.cos(theta) * 1.0;
            y = r * Math.sin(phi) * Math.sin(theta) * 1.0;
            z = r * Math.cos(phi) * 1.0;
            x += (Math.random() - 0.5) * 0.2;
            y += (Math.random() - 0.5) * 0.2;
            z += (Math.random() - 0.5) * 0.2;
    }
    
    return { x, y, z };
}

// 添加事件监听器
function addEventListeners() {
    // 窗口大小调整
    window.addEventListener('resize', onWindowResize);
    
    // 鼠标移动
    window.addEventListener('mousemove', onMouseMove);
    
    // UI 控件事件
    const shapeButtons = document.querySelectorAll('.shape-btn');
    shapeButtons.forEach(button => {
        button.addEventListener('click', onModelChange);
    });
    document.getElementById('color-picker').addEventListener('input', onColorChange);
    document.getElementById('scale-slider').addEventListener('input', onScaleChange);
    document.getElementById('spread-slider').addEventListener('input', onSpreadChange);
    document.getElementById('fullscreen-btn').addEventListener('click', toggleFullscreen);
    
    // 移动端触摸事件
    if (isMobile) {
        window.addEventListener('touchmove', onTouchMove);
        initHandPose();
    }
}

// 窗口大小调整
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// 鼠标移动事件
function onMouseMove(event) {
    mouseX = (event.clientX / window.innerWidth) * 2 - 1;
    mouseY = -(event.clientY / window.innerHeight) * 2 + 1;
    
    // 使用鼠标位置控制缩放和扩散
    scale = 0.5 + (mouseX + 1) * 1.5;
    spread = 0.5 + (mouseY + 1) * 0.75;
    
    updateParticleSystem();
}

// 触摸移动事件
function onTouchMove(event) {
    if (event.touches.length > 0) {
        const touch = event.touches[0];
        mouseX = (touch.clientX / window.innerWidth) * 2 - 1;
        mouseY = -(touch.clientY / window.innerHeight) * 2 + 1;
        
        scale = 0.5 + (mouseX + 1) * 1.5;
        spread = 0.5 + (mouseY + 1) * 0.75;
        
        updateParticleSystem();
    }
}

// 模型选择事件
function onModelChange(event) {
    // 更新按钮状态
    document.querySelectorAll('.shape-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    
    // 设置当前模型并创建粒子系统
    currentModel = event.target.dataset.shape;
    createParticleSystem();
}

// 颜色选择事件
function onColorChange(event) {
    particleColor = parseInt(event.target.value.replace('#', '0x'));
    updateParticleColors();
}

// 缩放滑块事件
function onScaleChange(event) {
    scale = parseFloat(event.target.value);
    updateParticleSystem();
}

// 扩散滑块事件
function onSpreadChange(event) {
    spread = parseFloat(event.target.value);
    updateParticleSystem();
}

// 更新粒子系统参数
function updateParticleSystem() {
    if (particleSystem) {
        particleSystem.material.uniforms.scale.value = scale;
        particleSystem.material.uniforms.spread.value = spread;
    }
}

// 更新粒子颜色
function updateParticleColors() {
    if (particleSystem) {
        const colors = particleSystem.geometry.attributes.color.array;
        const color = new THREE.Color(particleColor);
        
        for (let i = 0; i < colors.length; i += 3) {
            colors[i] = color.r;
            colors[i + 1] = color.g;
            colors[i + 2] = color.b;
        }
        
        particleSystem.geometry.attributes.color.needsUpdate = true;
    }
}

// 初始化手势检测
async function initHandPose() {
    try {
        // 创建视频元素
        video = document.getElementById('video');
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
        await video.play();
        
        // 加载手势模型
        handposeModel = await handPoseDetection.create('MediaPipeHands', {
            runtime: 'tfjs',
            modelType: 'full',
            maxHands: 2
        });
        
        // 开始手势检测
        detectHands();
    } catch (error) {
        console.error('手势检测初始化失败:', error);
    }
}

// 检测手势
async function detectHands() {
    if (!handposeModel || !video) return;
    
    try {
        const predictions = await handposeModel.estimateHands(video);
        
        if (predictions.length > 0) {
            // 检测OK手势
            const okGesture = predictions.some(hand => isOkGestureDetected(hand.landmarks));
            
            if (okGesture) {
                // OK手势 - 控制旋转
                isOkGesture = true;
                const hand = predictions[0].landmarks;
                const rotation = getOkGestureRotation(hand);
                
                if (previousOkRotation === 0) {
                    previousOkRotation = rotation;
                }
                
                const rotationDiff = rotation - previousOkRotation;
                particleSystem.rotation.y += rotationDiff * 0.1;
                
                previousOkRotation = rotation;
            } else {
                // 张手/握拳手势 - 控制大小
                isOkGesture = false;
                
                if (predictions.length === 2) {
                    // 获取两只手的指尖位置
                    const hand1 = predictions[0].landmarks;
                    const hand2 = predictions[1].landmarks;
                    
                    // 计算双手张开程度
                    const hand1Distance = getHandOpenDistance(hand1);
                    const hand2Distance = getHandOpenDistance(hand2);
                    const avgDistance = (hand1Distance + hand2Distance) / 2;
                    
                    // 平滑过渡
                    if (previousHandDistance === 0) {
                        previousHandDistance = avgDistance;
                    }
                    previousHandDistance = previousHandDistance * 0.8 + avgDistance * 0.2;
                    
                    // 映射到缩放和扩散
                    scale = 0.5 + previousHandDistance * 0.5;
                    spread = 0.5 + previousHandDistance * 0.5;
                    
                    updateParticleSystem();
                }
            }
        }
    } catch (error) {
        console.error('手势检测错误:', error);
    }
    
    requestAnimationFrame(detectHands);
}

// 计算手的张开程度
function getHandOpenDistance(landmarks) {
    // 计算拇指指尖与其他指尖的平均距离
    const thumbTip = landmarks[4];
    const fingerTips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
    
    let totalDistance = 0;
    for (const tip of fingerTips) {
        const dx = thumbTip.x - tip.x;
        const dy = thumbTip.y - tip.y;
        totalDistance += Math.sqrt(dx * dx + dy * dy);
    }
    
    return totalDistance / fingerTips.length;
}

// 检测OK手势（食指和中指伸直，其他手指弯曲）
function isOkGestureDetected(landmarks) {
    // 检查食指和中指是否伸直
    const indexTip = landmarks[8];
    const indexPIP = landmarks[6];
    const middleTip = landmarks[12];
    const middlePIP = landmarks[10];
    
    // 检查其他手指是否弯曲
    const ringTip = landmarks[16];
    const ringPIP = landmarks[14];
    const pinkyTip = landmarks[20];
    const pinkyPIP = landmarks[18];
    
    // 食指和中指伸直
    const indexStraight = indexTip.y < indexPIP.y;
    const middleStraight = middleTip.y < middlePIP.y;
    
    // 无名指和小指弯曲
    const ringBent = ringTip.y > ringPIP.y;
    const pinkyBent = pinkyTip.y > pinkyPIP.y;
    
    return indexStraight && middleStraight && ringBent && pinkyBent;
}

// 计算OK手势的旋转角度
function getOkGestureRotation(landmarks) {
    // 获取食指和中指的位置
    const indexTip = landmarks[8];
    const middleTip = landmarks[12];
    
    // 计算手指的角度
    const dx = middleTip.x - indexTip.x;
    const dy = middleTip.y - indexTip.y;
    
    // 返回角度（范围：-π 到 π）
    return Math.atan2(dy, dx);
}

// 切换全屏
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
    } else {
        document.exitFullscreen();
    }
}

// 动画循环
function animate() {
    requestAnimationFrame(animate);
    
    // 更新时间
    if (particleSystem) {
        particleSystem.material.uniforms.time.value += 0.01;
    }
    
    // 旋转粒子系统
    particleSystem.rotation.y += 0.005;
    
    // 渲染
    renderer.render(scene, camera);
}

// 初始化应用
window.addEventListener('DOMContentLoaded', initScene);