// Wet road, pavements, river and building facades.
// Everything is drawn in the shader, so it stays sharp at any distance.

const NOISE = /* glsl */`
float gsH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
uniform sampler2D uNz; // 128 px of random values, smoothed by the sampler
float gsN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture2D(uNz,(i+f+.5)/128.).r; }
float gsF(vec2 p){ return gsN(p)*.55+gsN(p*2.13+7.1)*.3+gsN(p*4.31+3.7)*.15; }
`;

// Expanding ring drawn by the Signal Scan, shared by every surface.
const SCAN = /* glsl */`
uniform vec4 uScan; // xyz origin, w radius (<0 = off)
vec3 gsScan(vec3 p){
  if(uScan.w<0.) return vec3(0.);
  float d=distance(p.xz,uScan.xz)-uScan.w;
  float ring=smoothstep(1.2,0.,abs(d));
  float trail=smoothstep(-16.,0.,d)*step(d,0.);
  vec3 g=abs(fract(p*1.0)-.5); float grid=smoothstep(.47,.5,max(max(g.x,g.y),g.z));
  float fade=1.-smoothstep(45.,75.,uScan.w);
  return (vec3(.25,.85,1.)*ring*2.2+vec3(.1,.55,.8)*trail*(grid*.7+.05))*fade;
}`;

// Street lamps stand every 11 m on alternating sides, so their light on far
// surfaces can be computed instead of costing real lights.
const LAMPS = /* glsl */`
vec3 gsLamps(vec3 p){
  float i=floor((58.-p.z)/11.+.5); float s=0.;
  for(int k=-1;k<=1;k++){ float j=clamp(i+float(k),0.,13.);
    vec3 l=vec3(mod(j,2.)<.5?-4.65:4.65,5.1,58.-11.*j); vec3 d=l-p; s+=1./(1.+dot(d,d)*.16); }
  return vec3(1.,.62,.3)*s;
}`;

export function createSurfaces(T, U, opts) {
  const texNoise = (size, draw, repeat = 1) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
    return t;
  };

  // tileable stone-grain height field, turned into a normal map
  const grainNormal = (() => {
    const n = 256, h = new Float32Array(n * n);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [cells, amp] of [[16, .35], [48, .5], [110, .9]]) {
      const g = Float32Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n * cells, v = y / n * cells, i = u | 0, j = v | 0;
        let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const q = (p, r) => g[(r % cells) * cells + (p % cells)];
        h[y * n + x] += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b);
      }
    }
    return texNoise(n, ctx => {
      const im = ctx.createImageData(n, n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const at = (p, r) => h[((r + n) % n) * n + ((p + n) % n)];
        const dx = (at(x - 1, y) - at(x + 1, y)) * 1.6, dy = (at(x, y - 1) - at(x, y + 1)) * 1.6;
        const l = Math.hypot(dx, dy, 1), k = (y * n + x) * 4;
        im.data[k] = (dx / l * .5 + .5) * 255; im.data[k + 1] = (dy / l * .5 + .5) * 255;
        im.data[k + 2] = (1 / l * .5 + .5) * 255; im.data[k + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
    });
  })();

  const nz = (() => {
    const n = 128, d = new Uint8Array(n * n); let k = 7; for (let i = 0; i < d.length; i++) { k = (k * 16807) % 2147483647; d[i] = k / 2147483647 * 255; }
    const t = new T.DataTexture(d, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return { value: t };
  })();
  const taps = opts.reflTaps;
  const share = s => { s.uniforms.uNz = nz; for (const k of ['uT', 'uScan', 'uRefl', 'uReflM', 'uWet', 'uReflOn', 'uSplash']) s.uniforms[k] = U[k]; };

  // kind: 0 road, 1 paving
  function wetGround(kind) {
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: 0, normalMap: grainNormal, envMapIntensity: .7 });
    m.normalScale.set(.3, .3);
    m.onBeforeCompile = s => {
      share(s);
      s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vec3 gp=(modelMatrix*vec4(position,1.)).xyz; vWP=gp; vWN=normalize(mat3(modelMatrix)*normal);
          vNormalMapUv = gp.xz*.55;`);
      s.fragmentShader = `varying vec3 vWP; varying vec3 vWN; uniform float uT,uWet,uReflOn; uniform sampler2D uRefl; uniform mat4 uReflM; uniform vec4 uSplash;
        ${NOISE}${SCAN}${LAMPS}
        float gsPud; vec2 gsRip;
        float gsLine(float d,float w){ float a=fwidth(d); return 1.-smoothstep(w-a,w+a,abs(d)); }
        // raindrop rings: value is a slope used to bend the reflection
        vec2 gsRipples(vec2 p){ vec2 r=vec2(0.);
          for(int k=0;k<2;k++){ float sc=k==0?1.7:2.9; vec2 q=p*sc+float(k)*3.3; vec2 c=floor(q),f=fract(q)-.5;
            float h=gsH(c), t=fract(uT*(.75+h*.5)+h*7.); vec2 o=(vec2(gsH(c+3.1),gsH(c+8.7))-.5)*.5; vec2 d=f-o; float l=length(d);
            float w=sin((l-t*.42)*48.)*smoothstep(.09,0.,abs(l-t*.42))*(1.-t); r+=d/max(l,.001)*w; }
          return r; }
        ` + s.fragmentShader
        .replace('#include <color_fragment>', `
          vec2 gp=vWP.xz; float top=step(.5,vWN.y);
          float big=gsF(gp*.23), mid=gsF(gp*1.7), fine=gsN(gp*38.);
          ${kind === 0 ? `
          vec3 c=mix(vec3(.022,.024,.028),vec3(.05,.052,.057),mid*.6+fine*.4);
          c*=1.-.35*smoothstep(.6,.2,abs(abs(gp.x)-1.55)-.45)*.6;                // darker wheel tracks
          float crack=smoothstep(.018,.0,abs(gsF(gp*.9+4.)-.5))*smoothstep(.45,.7,big)*smoothstep(.56,.48,big); c*=1.-crack*.5;
          float worn=.72+.28*smoothstep(.3,.6,gsF(gp*5.)); worn*=.85+.15*fine;
          float ax=abs(gp.x), on=step(gp.y,63.)*step(-79.,gp.y);
          float zebra=step(23.6,gp.y)*step(gp.y,27.2);
          float yl=max(gsLine(ax-2.86,.045),gsLine(ax-2.70,.045))*(1.-zebra);
          float dash=gsLine(gp.x,.055)*step(fract(gp.y/6.),.42)*(1.-step(21.,gp.y)*step(gp.y,30.));
          float zb=zebra*smoothstep(-.02,.02,sin(gp.x*4.9+1.57)*.5)*step(ax,3.0);
          float stopl=max(gsLine(gp.y-29.4,.12)*step(gp.x,0.),gsLine(gp.y-21.4,.12)*step(0.,gp.x))*step(ax,2.6);
          c=mix(c,vec3(.55,.40,.05),yl*worn*on); c=mix(c,vec3(.52,.53,.54),max(max(dash,zb),stopl)*worn*on);
          gsPud=smoothstep(.46,.64,big+.10*smoothstep(1.9,2.9,ax)+.05*mid);` : `
          // York stone slabs, staggered
          vec2 sl=gp/vec2(.62,.92); sl.y+=step(1.,mod(floor(sl.x),2.))*.5; vec2 id=floor(sl), sf=abs(fract(sl)-.5);
          float jw=max(sf.x*.62,sf.y*.92), jd=min((.5-sf.x)*.62,(.5-sf.y)*.92); float ja=fwidth(jd)+.001;
          float joint=1.-smoothstep(.008,.008+ja,jd);
          float far=smoothstep(.02,.12,ja); joint*=1.-far;
          vec3 c=mix(vec3(.085,.082,.078),vec3(.15,.142,.13),gsH(id))*(.72+.45*mid)*(.9+.2*fine);
          c=mix(c,vec3(.02),joint*.8);
          float kerb=step(abs(gp.x),3.38)*step(-80.,gp.y); c=mix(c,vec3(.16,.16,.165)*(.7+.4*fine),kerb);
          if(top<.5) c=vec3(.12,.12,.125)*(.6+.4*mid);
          gsPud=smoothstep(.56,.68,big+.04*mid)*.8*(1.-kerb*.5);`}
          gsPud*=uWet*top;
          gsRip=vec2(0.); float rd=distance(vWP,cameraPosition); if(uWet>.05&&rd<26.&&gsPud>.02) gsRip=gsRipples(gp)*smoothstep(26.,8.,rd)*uWet;
          float sd=distance(gp,uSplash.xy); gsRip+=normalize(gp-uSplash.xy+.001)*sin((sd-uSplash.z*2.2)*22.)*smoothstep(.45,0.,abs(sd-uSplash.z*2.2))*uSplash.w;
          diffuseColor.rgb=c*mix(1.,.62,uWet*(.6+.4*gsPud));`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.88,.56,uWet),uReflOn>.5?.07:.38,gsPud);`)
        .replace('#include <normal_fragment_maps>', `vec3 gsFlat=normal;
          #include <normal_fragment_maps>
          normal=normalize(mix(normal,gsFlat,gsPud*(uReflOn>.5?.92:.55)+smoothstep(12.,40.,distance(vWP,cameraPosition))*.6));`)
        .replace('#include <opaque_fragment>', `
          { vec3 V=normalize(cameraPosition-vWP); float nv=clamp(V.y,0.,1.); float dist=distance(cameraPosition,vWP);
            float fres=.035+.965*pow(1.-nv,5.);
            vec2 g=texture2D(normalMap,gp*.55).xy*2.-1.;
            float gloss=mix(.34,1.,gsPud)*uWet*top;
            if(uReflOn>.5){
              vec4 rp=uReflM*vec4(vWP,1.); vec2 uv=rp.xy/rp.w;
              vec2 bend=(g*mix(.030,.003,gsPud)+gsRip*.020)/(1.+dist*.05); uv+=bend*vec2(.55,1.6);
              float lod=mix(3.6,.4,gsPud), st=mix(.030,.0035,gsPud); vec3 r=vec3(0.); float w=0.;
              float j=gsH(gl_FragCoord.xy)-.5;
              for(int k=-${taps};k<=${taps};k++){ float o=(float(k)+j)*${(2 / taps).toFixed(1)}; float a=exp(-o*o*.28); r+=min(textureLod(uRefl,uv+vec2(0.,o*st),lod).rgb,vec3(6.))*a; w+=a; }
              r/=w; float amt=clamp(fres*1.35+.16*gsPud+.07,0.,1.)*gloss;
              outgoingLight=mix(outgoingLight,r,amt);
            } else { // no mirror pass (phones): sky tint plus lamp glints in the puddles
              outgoingLight+=(vec3(.035,.05,.085)*fres*2.+gsLamps(vWP+vec3(g.x*1.5,0.,g.y*3.))*.42)*gsPud*gloss;
            }
            outgoingLight+=diffuseColor.rgb*gsLamps(vWP)*1.7*mix(.55,1.,smoothstep(12.,30.,dist));
            outgoingLight+=(gsLamps(vWP)*.050+vec3(.006,.009,.015))*gsPud; // light scattered by rain-dimpled water
            outgoingLight+=vec3(.5,.65,.9)*length(gsRip)*.05*gsPud;
            outgoingLight+=gsScan(vWP)*top; }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'gs-ground' + kind;
    return m;
  }

  function river() {
    const m = new T.ShaderMaterial({
      fog: false,
      uniforms: { uT: U.uT, uRefl: U.uRefl, uReflM: U.uReflM, uReflOn: U.uReflOn, uWet: U.uWet, uNz: nz },
      vertexShader: `varying vec3 vWP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vWP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vWP; uniform float uT,uReflOn,uWet; uniform sampler2D uRefl; uniform mat4 uReflM; ${NOISE}
        float wv(vec2 p){ return gsN(p*vec2(.35,.9)+vec2(uT*.35,uT*.22))*.6+gsN(p*vec2(1.1,2.4)-vec2(uT*.5,-uT*.3))*.3+gsN(p*vec2(3.,5.)+uT*.8)*.1; }
        void main(){ vec2 p=vWP.xz; float e=.12, d=distance(cameraPosition,vWP);
          float h=wv(p); vec2 n=vec2(wv(p+vec2(e,0.))-h,wv(p+vec2(0.,e))-h)/e*.5/(1.+d*.006);
          vec3 V=normalize(cameraPosition-vWP); float fres=.06+.94*pow(1.-clamp(dot(V,normalize(vec3(-n.x*.5,1.,-n.y*.5))),0.,1.),4.);
          vec3 deep=vec3(.006,.014,.024), sky=vec3(.03,.05,.09); vec3 r=sky;
          if(uReflOn>.5){ vec4 rp=uReflM*vec4(vWP.x,0.,vWP.z,1.); vec2 uv=rp.xy/rp.w+n*vec2(.035,.10);
            r=vec3(0.); for(int k=0;k<4;k++) r+=min(textureLod(uRefl,uv+vec2(0.,(float(k)-1.5)*.022),1.5).rgb,vec3(5.)); r*=.25; }
          else { // no reflection pass: fake the bridge light columns
            for(int k=0;k<2;k++){ float x=k==0?-48.:48.; r+=vec3(1.,.55,.22)*.7*exp(-abs(p.x-x+n.x*14.)*.16); }
            r+=vec3(.15,.4,1.)*.3*exp(-abs(p.x+n.x*20.)*.04); }
          vec3 c=mix(deep,r,clamp(fres,0.,.95)); c+=vec3(.8,.9,1.)*pow(max(h-.62,0.)*3.,3.)*.25;
          gl_FragColor=vec4(c,1.); }`
    });
    return m;
  }

  // Victorian / Georgian street fronts with real depth behind the windows.
  // Geometry carries aF = (metres along the face, face width, building height, seed).
  function facade(detailed) {
    const m = new T.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = s => {
      share(s);
      s.vertexShader = 'attribute vec4 aF; varying vec4 vF; varying vec3 vWP,vWN;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=aF; vWP=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;');
      s.fragmentShader = `varying vec4 vF; varying vec3 vWP,vWN; uniform float uT; ${NOISE}${SCAN}${LAMPS}
        vec3 gsGlow; float gsGloss;
        float bx(vec2 p,vec2 h){ vec2 d=abs(p)-h; return max(d.x,d.y); }
        ` + s.fragmentShader
        .replace('#include <color_fragment>', `
          gsGlow=vec3(0.); gsGloss=0.; float dist=distance(cameraPosition,vWP); float up=step(.5,vWN.y);
          float seed=vF.w, W=vF.y, H=vF.z; float u=vF.x, v=vWP.y;
          float s1=gsH(vec2(seed,1.7)), s2=gsH(vec2(seed,5.3)), s3=gsH(vec2(seed,9.1));
          vec3 brickA=s1<.34?vec3(.20,.085,.055):s1<.62?vec3(.25,.20,.13):s1<.82?vec3(.30,.285,.25):vec3(.11,.10,.10);
          vec3 trim=vec3(.36,.34,.30)*(.8+.3*s2);
          float px=max(fwidth(u),fwidth(v))+1e-4;
          // brick courses, faded out before they alias
          float row=floor(v/.085); vec2 b=vec2(u/.24+mod(row,2.)*.5,v/.085); vec2 bf=abs(fract(b)-.5);
          float mort=smoothstep(.42,.49,max(bf.x*1.02,bf.y))*(1.-smoothstep(.02,.06,px));
          float stone=step(.62,s1)*step(s1,.82);
          float bh=texture2D(uNz,(floor(b)+.5)/128.).r; vec3 c=brickA*(.78+.44*mix(.5,bh,1.-smoothstep(.015,.05,px))+.25*gsN(vec2(u,v)*.6));
          c=mix(c,vec3(.17,.16,.145),mort*(1.-stone)*.75);
          c*=1.-.35*smoothstep(.55,.9,gsN(vec2(u*1.3,v*.12)+seed));             // rain streaks and soot
          float shopH=3.7, fh=3.25, n=max(1.,floor(W/(2.3+s2*.8))), cw=W/n;
          float fl=floor((v-shopH)/fh), cu=(fract(u/cw)-.5)*cw, ci=floor(u/cw);
          if(up>.5){ c=vec3(.03); }
          else if(dist>150.){ // far skyline: office floors, a third of them still working
            vec2 g=vec2(u/2.6,v/3.4), q=abs(fract(g)-.5); float on=gsH(floor(g)+seed*53.), fl2=gsH(vec2(floor(g.y),seed*17.));
            float pane=(1.-smoothstep(.36,.36+px/2.6,q.x))*(1.-smoothstep(.30,.30+px/3.4,q.y))*step(2.,v)*step(v,H-2.5);
            c=vec3(.03,.035,.045); gsGlow=mix(vec3(1.,.72,.42),vec3(.6,.8,1.),step(.7,s2))*pane*(step(.74,on)+step(.86,fl2)*.7)*(.45+.7*gsH(floor(g)+3.)); }
          else if(v>shopH && v<H-1.1){
            float fv=mod(v-shopH,fh); vec2 p=vec2(cu,fv-1.72); vec2 hw=vec2(min(.56+.12*s3,cw*.36),fl<.5?1.12:.98);
            float d=bx(p,hw); float fr=bx(p,hw+vec2(.13,.16)); float aa=px;
            c=mix(c,trim,1.-smoothstep(0.,aa,fr));
            float sill=1.-smoothstep(0.,aa,bx(p-vec2(0.,-hw.y-.16),vec2(hw.x+.2,.07))); c=mix(c,trim*1.25,sill);
            float sh=1.-smoothstep(0.,.14,abs(p.y+hw.y+.33)); c*=1.-.45*sh*step(abs(p.x),hw.x+.2);
            float win=1.-smoothstep(0.,aa,d);
            if(win>.001){
              float id=gsH(vec2(ci*3.1+fl*17.3,seed*91.)); float lit=step(.60,id);
              // interior mapping: a box room behind the glass
              vec3 V=normalize(vWP-cameraPosition); float into=abs(vWN.x)>.5?abs(V.x):abs(V.z); float along=abs(vWN.x)>.5?V.z*sign(vWN.x)*-1.:V.x*sign(vWN.z);
              vec3 rd=vec3(along,V.y,max(into,.08)); vec3 ro=vec3(p.x,p.y,0.); vec3 room=vec3(1.05,1.35,2.6);
              vec3 tt=(sign(rd)*vec3(room.xy,room.z)-ro)/rd; tt.z=room.z/rd.z; float t=min(min(tt.x,tt.y),tt.z); vec3 hp=ro+rd*t;
              vec3 wall=mix(vec3(.75,.5,.3),vec3(.5,.55,.6),gsH(vec2(id,2.)));
              float lampx=exp(-length(hp-vec3(.0,1.0,1.4))*.9);
              vec3 rm=wall*(tt.z<=t+.001?.55:.38)*(.35+2.1*lampx); rm*=1.-.55*step(.55,gsH(floor(hp.xy*1.4)+id*9.))*step(tt.z,t+.001);
              float cur=smoothstep(.0,.04,abs(p.x)-hw.x*(.45+.5*gsH(vec2(id,7.)))); rm=mix(rm,wall*.55*(.7+.3*sin(p.x*42.)),cur);
              vec3 warm=mix(vec3(1.,.66,.34),vec3(.62,.78,1.),step(.93,id)); if(id>.965) warm*=.7+.3*gsN(vec2(uT*6.,id*50.));
              vec3 inside=lit*rm*warm*1.5+(1.-lit)*vec3(.006,.009,.014);
              float bar=min(abs(p.x),abs(p.y)); if(s3>.5) bar=min(bar,min(abs(abs(p.y)-hw.y*.5),bar));
              float mull=1.-smoothstep(.022,.022+aa,bar); float edge=1.-smoothstep(.05,.05+aa,-d);
              gsGlow+=inside*win*(1.-max(mull,edge)); gsGloss=win*(1.-max(mull,edge));
              c=mix(c,mix(vec3(.01),trim*1.1,max(mull,edge)),win);
            }
            float band=1.-smoothstep(.09,.09+px,abs(fv-.05)); c=mix(c,trim*.9,band*step(.4,s2));
          } else if(v>=H-1.1){ c=mix(c,trim,step(H-.85,v)); }
          else {                                                                  // shopfront
            float sw=W/max(1.,floor(W/5.)), si=floor(u/sw), su=(fract(u/sw)-.5)*sw; float sid=gsH(vec2(si,seed*37.));
            vec3 paint=sid<.25?vec3(.015,.07,.045):sid<.5?vec3(.02,.03,.07):sid<.75?vec3(.09,.015,.02):vec3(.025);
            c=paint*(.8+.3*gsN(vec2(u,v)*3.)); vec2 p=vec2(su,v-1.55);
            float fas=1.-smoothstep(.27,.27+px,abs(v-3.2)); c=mix(c,paint*1.7,fas);
            float open=step(.42,sid); float d=bx(p-vec2(-.35,0.),vec2(sw*.5-.75,1.02)); float dr=bx(vec2(su-(sw*.5-.62),v-1.3),vec2(.42,1.28));
            float gl=1.-smoothstep(0.,px,min(d,dr));
            float bars=1.-smoothstep(.03,.03+px,abs(fract(su/1.1)-.5)*1.1); 
            vec3 sc=sid<.6?vec3(1.,.72,.4):sid<.85?vec3(.75,.88,1.):vec3(1.,.5,.6);
            // a stocked shop: goods in the window, shelves behind, pendant lamps
            vec3 V=normalize(vWP-cameraPosition); float into=max(abs(V.x*vWN.x+V.z*vWN.z),.12); vec2 sl=vec2(V.x*abs(vWN.z)+V.z*abs(vWN.x),V.y)/into;
            vec2 bq=vec2(u,v)+sl*1.9; vec3 room=mix(vec3(.30,.20,.13),vec3(.16,.19,.22),step(.6,sid))*(.35+.65*smoothstep(3.4,.6,abs(bq.y-1.7)*2.));
            vec2 sh=bq/vec2(.21,.52); vec2 si2=floor(sh), sf=fract(sh); float hgt=.35+.5*gsH(si2+sid*31.); float on=step(.18,gsH(si2+7.));
            vec3 good=.5+.5*cos(6.283*(gsH(si2+sid*9.)+vec3(0.,.33,.67))); good=mix(vec3(dot(good,vec3(.33))),good,.45);
            float item=step(.10,sf.x)*step(sf.x,.90)*step(.07,sf.y)*step(sf.y,hgt)*on; room=mix(room,good*.42,item*step(.5,bq.y)); room*=1.-.7*step(sf.y,.07);
            vec2 fq=vec2(u,v)+sl*.45; vec2 fc=vec2(fract(fq.x/1.1)-.5,fq.y); float fid=gsH(vec2(floor(fq.x/1.1),sid*50.));
            float body=min(length((fc*vec2(1.1,1.)-vec2(0.,1.95)))-.12,max(abs(fc.x*1.1)-.20+.05*sin(fc.y*5.),max(fc.y-1.8,.55-fc.y)));   // window display
            float disp=(1.-smoothstep(0.,px+.01,body))*step(.45,fid); room=mix(room,mix(vec3(.02,.025,.04),vec3(.16,.05,.04),fract(fid*7.)),disp);
            vec2 lq=vec2(u,v)+sl*1.0; vec2 lc=vec2(fract(lq.x/1.6)-.5,lq.y-2.65); float pend=exp(-dot(lc*vec2(1.6,1.),lc*vec2(1.6,1.))*90.)*2.6+exp(-length(lc*vec2(1.6,1.))*3.2)*.55;
            gsGlow+=gl*(1.-bars*.9)*(open*sc*(room*1.5+pend)+(1.-open)*vec3(.006));
            gsGlow+=fas*open*sc*.10; gsGloss=gl; c=mix(c,vec3(.01),gl);
          }
          if(v<.45&&up<.5) c=mix(c,vec3(.05),.7);
          diffuseColor.rgb=c;`)
        .replace('#include <opaque_fragment>', `
          outgoingLight+=gsGlow+diffuseColor.rgb*gsLamps(vWP)*1.35*mix(.35,1.,smoothstep(14.,32.,dist));
          outgoingLight+=vec3(.10,.14,.22)*gsGloss*pow(1.-abs(dot(normalize(cameraPosition-vWP),vWN)),3.);
          outgoingLight+=gsScan(vWP);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'gs-facade';
    return m;
  }

  // box (24 verts) with the aF attribute the facade shader needs
  function facadeBox(w, h, d, x, y, z, seed) {
    const g = new T.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z);
    return tagFacade(g, seed);
  }
  // Works on one box or on a merged run of boxes: 24 vertices each.
  function tagFacade(g, seed0) {
    const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 4);
    for (let b = 0; b < p.count; b += 24) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = b; i < b + 24; i++) for (let k = 0; k < 3; k++) { const v = p.getComponent(i, k); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
      const seed = seed0 ?? (Math.abs(Math.sin(lo[0] * 12.9 + lo[2] * 78.2)) * 43.7) % 1;
      for (let i = b; i < b + 24; i++) {
        const ax = Math.abs(n.getX(i)) > .5 ? 2 : 0;
        a.set([p.getComponent(i, ax) - lo[ax], hi[ax] - lo[ax], hi[1], seed], i * 4);
      }
    }
    g.setAttribute('aF', new T.BufferAttribute(a, 4));
    return g;
  }

  return { wetGround, river, facade, facadeBox, tagFacade, grainNormal };
}
