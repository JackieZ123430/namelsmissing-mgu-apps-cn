'use strict';
function enumText(v,items){if(typeof v==="string"&&Object.prototype.hasOwnProperty.call(items,v))return v; if(Number.isInteger(v))return Object.keys(items).find(k=>items[k]===v)||null;return null;}
function availability(v){if(!Array.isArray(v))return "Unknown format";if(v.some(x=>x&&enumText(x.availabilityParkingFctRES,{AUTO_MODE_CPF:1,REMOTE_ENGINGE_START:2})==="REMOTE_ENGINGE_START"))return "RES advertised";if(v.every(x=>x&&enumText(x.availabilityParkingFctRES,{AUTO_MODE_CPF:1,REMOTE_ENGINGE_START:2})==="AUTO_MODE_CPF"))return "RES not advertised";return "Unknown value";}
function setup(v){const x=enumText(v&&v.statusSetupRemoteStart,{KEINE_AKTION_NICHT_VERFUEGBAR:0,REMOTE_ENGINE_START_AUS:1,REMOTE_ENGINE_START_EIN:2,SIGNAL_UNBEFUELLT:3});return ({KEINE_AKTION_NICHT_VERFUEGBAR:"Not available / no action",REMOTE_ENGINE_START_AUS:"Off",REMOTE_ENGINE_START_EIN:"On",SIGNAL_UNBEFUELLT:"Unknown (unfilled)"})[x]||"Unknown value";}
function engine(v){const x=enumText(v&&v.statusEngineRunDrive,{MOTOR_AUS:0,MOTOR_STARTET:1,MOTOR_LAEUFT:2,SIGNAL_UNGUELTIG:3});return ({MOTOR_AUS:"Off",MOTOR_STARTET:"Starting",MOTOR_LAEUFT:"Running",SIGNAL_UNGUELTIG:"Invalid"})[x]||"Unknown value";}
function master(v){return v===true?"True":v===false?"False":"Unknown value";}
function rpm(v){const n=v&&v.actualValueRPMEngineCrankshaft;return Number.isInteger(n)&&n>=0&&n<65535?String(n)+" raw":"Unknown value";}
module.exports={availability,setup,engine,master,rpm};
