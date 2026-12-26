# Playback: sound delay, all light programs ready before the music starts, steady quality around a drop.
change('function loop(now) {',Path('live.js').read_text()+'\nfunction loop(now) {')
change('const leadTime=()=>renderMode||isIdle?0:lightLead/1000;','const leadTime=()=>renderMode||isIdle?0:lightLead/1000+liveConfig.screen-soundLag();')
change("    if(now>qualityTime+2600){\n      slowFrames=fpsA>41?","    if(now>qualityTime+2600&&!nearDrop(songTime())){\n      slowFrames=levelSlow(fpsA,autoLevel)?")
change("fastFrames>360&&autoLevel<2?1:0;","fastFrames>360&&autoLevel<levelCap?1:0;")
change("if(move){autoLevel+=move;","if(move){autoLevel+=move;levelMoved(move,autoLevel,now);")
change("    $('prog').classList.add('hidden');\n    audio.currentTime = 0;","    setProg(1,'Lichter vorbereiten …');await tick();levelCap=2;\n    try{warmUp()}catch(e){console.warn(e)}\n    $('prog').classList.add('hidden');\n    audio.currentTime = 0;")
