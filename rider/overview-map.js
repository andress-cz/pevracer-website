import {createSatelliteMap,L} from './satellite-map.js';

// Same colours as the Android app's overview maps (OverviewColors).
export const OVERVIEW_COLORS={mine:'#FFB000',others:'#2F9BFF'};

function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
const valid=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;

/**
 * A map of places (tracks or events) with a two-colour legend.
 * places: [{lat,lon,mine,title,detail,href,action}] — `action` is the popup link text.
 */
export function mountOverviewMap(host,{places,mineLabel,othersLabel}){
  const shown=places.filter(valid);
  const legend=node('div',null,'overview-legend');
  for(const [mine,label] of [[true,mineLabel],[false,othersLabel]]){
    const item=node('span',null,'overview-legend-item'),dot=node('span',null,'overview-dot');
    dot.style.background=mine?OVERVIEW_COLORS.mine:OVERVIEW_COLORS.others;
    item.append(dot,label+' · '+shown.filter(p=>p.mine===mine).length);legend.append(item);
  }
  const canvas=node('div',null,'overview-map');
  host.append(legend,canvas);
  if(!shown.length)host.append(node('p','Nothing to show on the map yet.','quiet'));
  const map=createSatelliteMap(canvas);
  // Draw the rider's own places last so they sit on top of other riders'.
  for(const place of [...shown].sort((a,b)=>Number(a.mine)-Number(b.mine))){
    const popup=node('div',null,'overview-popup');
    popup.append(node('strong',place.title),node('small',place.detail));
    const open=node('a',place.action||'Open');open.href=place.href;popup.append(open);
    L.circleMarker([place.lat,place.lon],{radius:8,weight:2,color:'#fff',fillOpacity:1,
      fillColor:place.mine?OVERVIEW_COLORS.mine:OVERVIEW_COLORS.others}).bindPopup(popup).addTo(map);
  }
  if(shown.length)map.pevSetHome(L.latLngBounds(shown.map(p=>[p.lat,p.lon])),{padding:[32,32],maxZoom:14});
  return map;
}

/**
 * A "Show on map" button that loads the places on first use and toggles the map.
 * Returns [button, box]; place them where they belong.
 */
export function overviewToggle({label='Show on map',load,mineLabel,othersLabel}){
  const btn=node('button',label,'btn');btn.type='button';btn.setAttribute('aria-expanded','false');
  const box=node('div',null,'overview-box');box.hidden=true;
  let map=null;
  btn.onclick=async()=>{
    if(!box.hidden){box.hidden=true;btn.setAttribute('aria-expanded','false');btn.textContent=label;return;}
    box.hidden=false;btn.setAttribute('aria-expanded','true');btn.textContent='Hide map';
    if(map)return;
    box.replaceChildren(node('p','Loading the map…','quiet'));btn.disabled=true;
    try{
      const places=await load();box.replaceChildren();
      map=mountOverviewMap(box,{places,mineLabel,othersLabel});
    }catch(error){box.replaceChildren(node('p','Could not load the map: '+error.message,'msg error'));}
    finally{btn.disabled=false;}
  };
  return [btn,box];
}
