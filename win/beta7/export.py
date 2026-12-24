# Video export: plain MP4 (no fragments), tested encoders, no swallowed errors.
change("fastStart: 'fragmented', firstTimestampBehavior","fastStart: false, firstTimestampBehavior")
change("""      if(pos!==bytes)throw Error('Ungültige MP4-Reihenfolge.');
      pend.push(data)""","""      // The muxer returns once to the start to enter the media size. Only that block stays editable.
      if(pos<bytes){
        if(!head||pos+data.byteLength>head.byteLength)throw Error('Ungültige MP4-Reihenfolge.');
        head.set(data,pos);return
      }
      if(pos!==bytes)throw Error('Ungültige MP4-Reihenfolge.');
      if(!head){head=data.slice();bytes=head.byteLength;return}
      pend.push(data)""")
change("const parts = []; let pend = [], pendBytes = 0, bytes = 0;","const parts = []; let frames = 0, head = null, pend = [], pendBytes = 0, bytes = 0;")
change("lastVideo={blob:new Blob(parts,{type:'video/mp4'}),name}","lastVideo={blob:new Blob([head,...parts],{type:'video/mp4'}),name}")
change("new VideoEncoder({output: (c, m) => muxer.addVideoChunk(c, m), error: e => encErr = e})","new VideoEncoder({output: (c, m) => {try{muxer.addVideoChunk(c, m);frames++}catch(e){encErr??=e}}, error: e => encErr ??= e})")
change("new AudioEncoder({output: (c, m) => muxer.addAudioChunk(c, m), error: e => encErr = e})","new AudioEncoder({output: (c, m) => {try{muxer.addAudioChunk(c, m)}catch(e){encErr??=e}}, error: e => encErr ??= e})")
change("muxer.finalize();await writes;","if(!frames)throw Error('Der Encoder hat kein Bild geliefert.');\n    muxer.finalize();await writes;")
# isConfigSupported is only a promise. Encode a few frames before the render starts.
change("async function pickVideoConfig(w, h, fps) {","""const inTime=(p,ms=8000)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('Zeitüberschreitung')),ms))]);
async function tryVideo(cfg){
  let enc,fail=null,out=0,desc=false;
  try{
    const c=new OffscreenCanvas(cfg.width,cfg.height),g=c.getContext('2d');
    enc=new VideoEncoder({output:(x,m)=>{out++;if(m?.decoderConfig?.description)desc=true},error:e=>fail=e});enc.configure(cfg);
    for(let i=0;i<3;i++){g.fillStyle=['#103','#a42','#4ac'][i];g.fillRect(0,0,cfg.width,cfg.height);const f=new VideoFrame(c,{timestamp:Math.round(i*1e6/cfg.framerate)});enc.encode(f,{keyFrame:!i});f.close()}
    await inTime(enc.flush());return !fail&&out===3&&desc
  }catch{return false}finally{try{enc.close()}catch{}}
}
async function tryAudio(cfg){
  let enc,fail=null,out=0;
  try{
    enc=new AudioEncoder({output:()=>out++,error:e=>fail=e});enc.configure(cfg);
    const a=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:9600,numberOfChannels:2,timestamp:0,data:new Float32Array(19200)});enc.encode(a);a.close();
    await inTime(enc.flush());return !fail&&out>0
  }catch{return false}finally{try{enc.close()}catch{}}
}
async function pickVideoConfig(w, h, fps) {""")
change("for (const hw of ['prefer-hardware', 'no-preference'])","for (const hw of ['prefer-hardware', 'no-preference', 'prefer-software'])")
change("if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg;","if ((await VideoEncoder.isConfigSupported(cfg)).supported && await tryVideo(cfg)) return cfg;")
change("for (const c of [{codec: 'mp4a.40.2', m: 'aac'}, {codec: 'opus', m: 'opus'}]) {","// Windows encodes AAC up to 192 kbit/s. Opus is the last resort, many players stay silent with it.\n  for (const c of [{codec: 'mp4a.40.2', m: 'aac', b: 192000}, {codec: 'mp4a.40.2', m: 'aac', b: 160000}, {codec: 'mp4a.40.2', m: 'aac', b: 128000}, {codec: 'opus', m: 'opus', b: 192000}]) {")
change("bitrate: c.m === 'aac' ? 256000 : 192000}","bitrate: c.b}")
change("if ((await AudioEncoder.isConfigSupported(cfg)).supported) return","if ((await AudioEncoder.isConfigSupported(cfg)).supported && await tryAudio(cfg)) return")
change("const vcfg=canWC?await pickVideoConfig","if(canWC)toast('Encoder wird geprüft …');\n    const vcfg=canWC?await pickVideoConfig")
