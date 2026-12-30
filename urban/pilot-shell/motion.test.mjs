import test from'node:test';import assert from'node:assert/strict';
import{staggerDelay,telemetryState,spotlightVars,bentoTracks,STAGGER_MS}from'./motion.mjs';
test('stagger 45ms diagonal cascade, capped, reduced=0',()=>{
 assert.equal(staggerDelay(0),0);assert.equal(staggerDelay(1),45);assert.equal(staggerDelay(4),45);
 assert.equal(staggerDelay(5),90);assert.equal(staggerDelay(99),STAGGER_MS*8);assert.equal(staggerDelay(5,4,true),0)});
test('telemetry idle/auto/sla precedence',()=>{
 assert.equal(telemetryState({}),'idle');assert.equal(telemetryState({auto:true}),'auto');
 assert.equal(telemetryState({auto:true,slaAlert:true}),'sla')});
test('spotlight vars clamp to card',()=>{
 assert.deepEqual(spotlightVars(50,25,100,50),{mx:50,my:50});
 assert.deepEqual(spotlightVars(-10,999,100,50),{mx:0,my:100});
 assert.deepEqual(spotlightVars(1,1,0,0),{mx:50,my:50})});
test('bento active 1.35fr siblings 1fr',()=>{
 assert.equal(bentoTracks(4,2),'1fr 1fr 1.35fr 1fr');assert.equal(bentoTracks(4,-1),'1fr 1fr 1fr 1fr')});
