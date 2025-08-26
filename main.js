// main.js - Orbit Catcher
(() => {
  const canvas = document.getElementById('game');
  const scoreEl = document.querySelector('#score span');
  const bestEl = document.querySelector('#best span');
  const overlay = document.getElementById('overlay');
  const startBtn = document.getElementById('start');
  const howBtn = document.getElementById('how');
  const howPanel = document.getElementById('howPanel');
  const closeHow = document.getElementById('closeHow');
  const leaderboard = document.getElementById('leaderboard');
  const fullscreenBtn = document.getElementById('fullscreen');

  // three.js setup
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070316, 0.002);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);
  camera.position.set(0, 6, 18);

  // lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x202040, 0.8);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.6);
  dir.position.set(5,10,7);
  scene.add(dir);

  // world group
  const world = new THREE.Group();
  scene.add(world);

  // player (ship)
  const ship = new THREE.Group();
  const shipGeom = new THREE.ConeGeometry(0.6, 1.6, 8);
  const shipMat = new THREE.MeshStandardMaterial({emissive:0x88f0ff,metalness:0.2,roughness:0.4});
  const shipMesh = new THREE.Mesh(shipGeom, shipMat);
  shipMesh.rotation.x = Math.PI/2;
  ship.add(shipMesh);
  ship.position.set(0,0,0);
  scene.add(ship);

  // ground grid (circular orbital guides)
  const rings = new THREE.Group();
  world.add(rings);

  function makeRing(radius){
    const geo = new THREE.TorusGeometry(radius, 0.02, 6, 120);
    const mat = new THREE.MeshBasicMaterial({color:0x33415a,transparent:true,opacity:0.35});
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI/2;
    rings.add(m);
  }

  for(let r=4; r<80; r+=4) makeRing(r);

  // particle / star background
  const starGeometry = new THREE.BufferGeometry();
  const starCount = 800;
  const starPos = new Float32Array(starCount*3);
  for(let i=0;i<starCount;i++){
    starPos[i*3+0] = (Math.random()-0.5)*400;
    starPos[i*3+1] = (Math.random()-0.5)*200;
    starPos[i*3+2] = (Math.random()-0.5)*400;
  }
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPos,3));
  const starMat = new THREE.PointsMaterial({size:0.6});
  const stars = new THREE.Points(starGeometry, starMat);
  scene.add(stars);

  // orbs and obstacles
  const orbs = [];
  const obstacles = [];
  let spawnTimer = 0;
  let spawnInterval = 1.2;
  let difficulty = 0.0;
  let score = 0;

  function spawnOrb(){
    const geo = new THREE.SphereGeometry(0.7,16,12);
    const mat = new THREE.MeshStandardMaterial({emissive:0x8fffa6,roughness:0.2,metalness:0.4});
    const m = new THREE.Mesh(geo, mat);
    // spawn on a ring
    const radius = 6 + Math.random()*60;
    const angle = Math.random()*Math.PI*2;
    m.position.set(Math.cos(angle)*radius, (Math.random()-0.5)*5, Math.sin(angle)*radius);
    m.userData = {type:'orb',angle,rad:radius,rotSpeed:0.2+Math.random()*0.8};
    scene.add(m);
    orbs.push(m);
  }

  function spawnObstacle(){
    const geo = new THREE.BoxGeometry(2,2,2);
    const mat = new THREE.MeshStandardMaterial({color:0xff6b6b,metalness:0.1,roughness:0.8});
    const m = new THREE.Mesh(geo, mat);
    const radius = 8 + Math.random()*60;
    const angle = Math.random()*Math.PI*2;
    m.position.set(Math.cos(angle)*radius, (Math.random()-0.5)*6, Math.sin(angle)*radius);
    m.userData = {type:'obs',angle,rad:radius,rotSpeed:0.1+Math.random()*0.6};
    scene.add(m);
    obstacles.push(m);
  }

  // simple collision check
  function checkCollisions(){
    const shipPos = new THREE.Vector3();
    ship.getWorldPosition(shipPos);
    // orbs
    for(let i=orbs.length-1;i>=0;i--){
      const o = orbs[i];
      const d = o.position.distanceTo(shipPos);
      if(d < 1.8){
        score += 1;
        scoreEl.textContent = score;
        // small pop effect
        const s = 0.6;
        o.scale.set(s,s,s);
        scene.remove(o);
        orbs.splice(i,1);
        // spawn small ring particles (quick)
        continue;
      }
    }
    // obstacles
    for(let i=obstacles.length-1;i>=0;i--){
      const ob = obstacles[i];
      const d = ob.position.distanceTo(shipPos);
      if(d < 2.1){
        // hit -> end game
        endGame();
        return;
      }
    }
  }

  // input
  const input = {x:0,y:0};
  const keys = {};
  window.addEventListener('keydown', e=>{ keys[e.key.toLowerCase()]=true; });
  window.addEventListener('keyup', e=>{ keys[e.key.toLowerCase()]=false; });
  // device orientation
  if(window.DeviceOrientationEvent){
    window.addEventListener('deviceorientation', e=>{
      // gamma left-right, beta front-back
      if(e.gamma !== null){
        input.x = THREE.MathUtils.clamp(e.gamma/40, -1, 1);
        input.y = THREE.MathUtils.clamp(e.beta/40, -1, 1);
      }
    }, true);
  }

  function processKeyboard(){
    input.x = 0;
    input.y = 0;
    if(keys['arrowleft'] || keys['a']) input.x = -1;
    if(keys['arrowright'] || keys['d']) input.x = 1;
    if(keys['arrowup'] || keys['w']) input.y = 1;
    if(keys['arrowdown'] || keys['s']) input.y = -1;
  }

  // camera follow
  const camOffset = new THREE.Vector3(0,6,18);
  function updateCamera(){
    const target = new THREE.Vector3();
    ship.getWorldPosition(target);
    const desired = target.clone().add(camOffset);
    camera.position.lerp(desired, 0.06);
    camera.lookAt(target);
  }

  // start / end
  let running = false;
  function startGame(){
    overlay.classList.add('hidden');
    overlay.classList.remove('visible');
    score = 0; scoreEl.textContent = score;
    difficulty = 0;
    spawnInterval = 1.2;
    // clear existing
    orbs.forEach(o=>scene.remove(o)); orbs.length=0;
    obstacles.forEach(o=>scene.remove(o)); obstacles.length=0;
    running = true;
  }
  function endGame(){
    running = false;
    overlay.classList.remove('hidden'); overlay.classList.add('visible');
    // record score
    saveScore(score);
    updateLeaderboard();
  }

  // persistent leaderboard in localStorage
  function loadLeaderboard(){
    const raw = localStorage.getItem('oc_leaderboard') || '[]';
    try { return JSON.parse(raw); } catch(e){ return []; }
  }
  function saveScore(s){
    const lb = loadLeaderboard();
    lb.push({score:s, at: Date.now()});
    lb.sort((a,b)=>b.score-a.score);
    while(lb.length>10) lb.pop();
    localStorage.setItem('oc_leaderboard', JSON.stringify(lb));
    const best = lb.length?lb[0].score:0;
    bestEl.textContent = best;
  }
  function updateLeaderboard(){
    const lb = loadLeaderboard();
    leaderboard.innerHTML = lb.map(item=>`<li>${item.score} — ${new Date(item.at).toLocaleString()}</li>`).join('');
    const best = lb.length?lb[0].score:0;
    bestEl.textContent = best;
  }
  updateLeaderboard();

  // full screen
  fullscreenBtn.addEventListener('click', ()=>{
    if(!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  });

  howBtn.addEventListener('click', ()=>{ howPanel.classList.remove('hidden'); overlay.classList.add('hidden'); });
  closeHow.addEventListener('click', ()=>{ howPanel.classList.add('hidden'); overlay.classList.remove('hidden'); });

  startBtn.addEventListener('click', startGame);

  // main loop
  const clock = new THREE.Clock();
  function animate(){
    requestAnimationFrame(animate);
    const dt = clock.getDelta();

    // input
    processKeyboard();
    // move ship smoothly
    ship.position.x += input.x * 12 * dt;
    ship.position.y += input.y * 6 * dt;
    // clamp
    ship.position.x = THREE.MathUtils.clamp(ship.position.x, -40, 40);
    ship.position.y = THREE.MathUtils.clamp(ship.position.y, -10, 18);

    // rotate ship to face direction
    ship.rotation.z = -input.x * 0.3;
    ship.rotation.x = -input.y * 0.12;

    // spawn
    if(running){
      spawnTimer += dt;
      difficulty += dt * 0.02;
      if(spawnTimer > spawnInterval){
        spawnTimer = 0;
        // dynamic spawn decisions
        const r = Math.random();
        spawnOrb();
        if(r < Math.min(0.5, 0.15 + difficulty)) spawnObstacle();
        // make spawning faster with difficulty
        spawnInterval = Math.max(0.25, 1.2 - difficulty*0.35);
      }
    }

    // move orbs and obstacles slowly to simulate ship forward movement
    const forwardSpeed = 10 + difficulty*12;
    orbs.forEach(o=>{
      // rotate around center
      o.userData.angle += (o.userData.rotSpeed*0.2) * dt * (1+difficulty*0.5);
      const a = o.userData.angle, r = o.userData.rad;
      o.position.set(Math.cos(a)*r, o.position.y, Math.sin(a)*r);
      o.rotation.y += dt * 1.2;
    });
    obstacles.forEach(o=>{
      o.userData.angle += (o.userData.rotSpeed*0.1) * dt * (1+difficulty*0.9);
      const a = o.userData.angle, r = o.userData.rad;
      o.position.set(Math.cos(a)*r, o.position.y, Math.sin(a)*r);
      o.rotation.x += dt * 0.9;
      o.rotation.y += dt * 0.6;
    });

    checkCollisions();
    updateCamera();
    renderer.render(scene, camera);
  }
  animate();

  // responsive
  window.addEventListener('resize', ()=> {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth/window.innerHeight; camera.updateProjectionMatrix();
  });

  // simple autoplay on load for demo (disabled): user must start
  // expose for debugging
  window._OC = {scene, ship, orbs, obstacles};
})();