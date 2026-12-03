import {createSatelliteMap,L} from './satellite-map.js';

// Same colours as the Android app's overview maps (OverviewColors).
export const OVERVIEW_COLORS={mine:'#FFB000',others:'#2F9BFF',library:'#2DBE6C'};
const colorOf=p=>p.mine?OVERVIEW_COLORS.mine:p.library?OVERVIEW_COLORS.library:OVERVIEW_COLORS.others;

function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
const valid=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;

/**
 * A map of places (tracks or events) with a colour legend.
 * places: [{lat,lon,mine,library,title,detail,href,action}] — `action` is the popup link text;
 * `library` marks track library places, listed under `libraryLabel` when it is given.
 */
export function mountOverviewMap(host,{places,mineLabel,othersLabel,libraryLabel}){
  const shown=places.filter(valid);
  const legend=node('div',null,'overview-legend');
  const groups=[[mineLabel,{mine:true}],[othersLabel,{}]];
  if(libraryLabel)groups.push([libraryLabel,{library:true}]);
  for(const [label,kind] of groups){
    const item=node('span',null,'overview-legend-item'),dot=node('span',null,'overview-dot');
    dot.style.background=colorOf(kind);
    item.append(dot,label+' · '+shown.filter(p=>colorOf(p)===colorOf(kind)).length);legend.append(item);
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
      fillColor:colorOf(place)}).bindPopup(popup).addTo(map);
  }
  if(shown.length)map.pevSetHome(L.latLngBounds(shown.map(p=>[p.lat,p.lon])),{padding:[32,32],maxZoom:14});
  return map;
}

/**
 * A "Show on map" button that loads the places on first use and toggles the map.
 * Returns [button, box]; place them where they belong.
 */
export function overviewToggle({label='Show on map',load,mineLabel,othersLabel,libraryLabel}){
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
      map=mountOverviewMap(box,{places,mineLabel,othersLabel,libraryLabel});
    }catch(error){box.replaceChildren(node('p','Could not load the map: '+error.message,'msg error'));}
    finally{btn.disabled=false;}
  };
  return [btn,box];
}
