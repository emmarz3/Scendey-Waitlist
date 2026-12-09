import Link from "next/link";import {redirect} from "next/navigation";import {db} from "@/lib/db";import {currentAdmin} from "@/lib/security";import {CampaignManager} from "@/components/campaign-manager";import {AdminSettings} from "@/components/admin-settings";
const links=[["Overview","/admin"],["Entries","/admin/entries"],["Segments","/admin/segments"],["Invitations","/admin/invitations"],["Campaigns","/admin/campaigns"],["Referrals","/admin/referrals"],["Analytics","/admin/analytics"],["Settings","/admin/settings"],["Audit log","/admin/audit"]];
export async function AdminPage({section,search="",id="",page=1}:{section:string;search?:string;id?:string;page?:number}){const currentPage=Math.max(1,Number.isSafeInteger(page)?page:1);const pageSize=50;const admin=await currentAdmin();if(!admin)redirect("/admin/sign-in");let body:React.ReactNode;
if(section==="Overview"||section==="Analytics"||section==="Segments"){const [total,brands,shoppers,pending,confirmed,sources]=await Promise.all([db.waitlistEntry.count(),db.waitlistEntry.count({where:{role:"BRAND"}}),db.waitlistEntry.count({where:{role:"SHOPPER"}}),db.waitlistEntry.count({where:{status:"PENDING"}}),db.waitlistEntry.count({where:{status:"CONFIRMED"}}),db.waitlistEntry.groupBy({by:["source"],_count:{_all:true},orderBy:{_count:{source:"desc"}},take:10})]);body=<><div className="admin-grid">{[["Numbered waitlist",total],["Brands",brands],["Shoppers",shoppers],["Pending verification",pending],["Confirmed",confirmed]].map(([k,v])=><div key={k} className="admin-stat"><span>{k}</span><strong>{v}</strong></div>)}</div><h2 className="dash-title">Signup source</h2><AdminTable heads={["Source","Entries"]} rows={sources.map(x=>[x.source??"Direct",String(x._count._all)])}/><p className="form-meta">Conversion: {total?Math.round(confirmed/total*100):0}% of recorded signups confirmed ({confirmed}/{total}).</p></>}
else if(section==="Entries"){
  const query=search.trim();
  const where=query?{OR:[
    {email:{contains:query,mode:"insensitive" as const}},
    {name:{contains:query,mode:"insensitive" as const}},
    {brandName:{contains:query,mode:"insensitive" as const}},
    {phone:{contains:query,mode:"insensitive" as const}}
  ]}:{};
  const [allEntries,total,pending,confirmed,entries]=await Promise.all([
    db.waitlistEntry.count(),
    db.waitlistEntry.count({where}),
    db.waitlistEntry.count({where:{...where,status:"PENDING"}}),
    db.waitlistEntry.count({where:{...where,status:"CONFIRMED"}}),
    db.waitlistEntry.findMany({where,orderBy:{queueNumber:"asc"},skip:(currentPage-1)*pageSize,take:pageSize,select:{id:true,queueNumber:true,email:true,name:true,phone:true,role:true,brandName:true,status:true,createdAt:true}})
  ]);
  const pageCount=Math.max(1,Math.ceil(total/pageSize));
  body=<>
    <section className="admin-register-card">
      <div><span className="eyebrow">Live registration register</span><h2>Every signup, in order.</h2><p>Each saved registration receives a permanent number. Numbers never change when new people join.</p></div>
      <div className="admin-register-total"><span>Total registrations</span><strong>{allEntries.toLocaleString("en-NG")}</strong><small>Numbered waitlist entries</small></div>
    </section>
    <div className="admin-grid admin-grid-compact">
      {[["Matching records",total],["Pending verification",pending],["Confirmed",confirmed]].map(([label,value])=><div key={label} className="admin-stat"><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <div className="admin-register-toolbar">
      <form className="admin-search" method="get"><input name="q" defaultValue={query} placeholder="Search name, brand, email or phone"/><button className="button button-dark button-small">Search</button>{query&&<Link className="button button-quiet button-small" href="/admin/entries">Clear</Link>}</form>
      <a className="button button-quiet button-small" href="/api/admin/export">Export CSV</a>
    </div>
    <AdminTable heads={["Waitlist no.","Name / brand","Email","Phone","Type","Status","Joined"]} rows={entries.map(x=>[
      "#"+String(x.queueNumber).padStart(4,"0"),
      "/admin/entries/"+x.id+"|"+(x.name??x.brandName??"View entry"),
      "/admin/entries/"+x.id+"|"+x.email,
      x.phone??"—",x.role,x.status,x.createdAt.toLocaleDateString("en-GB")
    ])}/>
    <div className="admin-pager"><span>Showing {total===0?0:(currentPage-1)*pageSize+1}–{Math.min(currentPage*pageSize,total)} of {total} records</span><div>{currentPage>1&&<Link className="button button-quiet button-small" href={"?q="+encodeURIComponent(query)+"&p="+(currentPage-1)}>Previous</Link>}{currentPage<pageCount&&<Link className="button button-dark button-small" href={"?q="+encodeURIComponent(query)+"&p="+(currentPage+1)}>Next</Link>}</div></div>
  </>;
}
else if(section==="Entry detail"){const e=await db.waitlistEntry.findUnique({where:{id},include:{tokens:true,events:true,referrals:true,statusHistory:{orderBy:{createdAt:"desc"}}}});body=e?<><div className="status-box"><p>Registration number: <strong>#{String(e.queueNumber).padStart(4,"0")}</strong></p><p>Email: <strong>{e.email}</strong></p><p>Phone: {e.phone??"—"}</p><p>Role: {e.role} · Status: {e.status}</p><p>Consent: {e.consent?`Yes (${e.consentVersion}, ${e.consentAt?.toISOString()})`:"No"}</p><p>Source: {e.source??"Direct"} · Created: {e.createdAt.toISOString()}</p><p>Brand: {e.brandName??"—"} · Category: {e.category??"—"}</p><p>Location: {e.location??"—"} · Unsubscribed: {e.unsubscribedAt?.toISOString()??"No"}</p></div><h2 className="dash-title">Status history</h2><AdminTable heads={["From","To","Date"]} rows={e.statusHistory.map(x=>[x.from,x.to,x.createdAt.toISOString()])}/><h2 className="dash-title">Campaign activity</h2><AdminTable heads={["Event","Date"]} rows={e.events.map(x=>[x.event,x.createdAt.toISOString()])}/></>:<p>Entry not found.</p>}
else if(section==="Invitations"){const invites=await db.invitation.findMany({orderBy:{createdAt:"desc"},take:100});body=<><InviteCreator/><AdminTable heads={["Code","Batch","Type","Uses","Expires"]} rows={invites.map(x=>[x.code,x.batch??"—",x.role??"Any",`${x.uses}/${x.maxUses}`,x.expiresAt?.toISOString()??"Never"])}/></>}
else if(section==="Referrals"){const refs=await db.referral.findMany({orderBy:{createdAt:"desc"},take:100});body=<><p>Only referrals linked to verified entries are attributed. Review unusual repeated activity before acting.</p><AdminTable heads={["Referrer ID","Referred entry","Confirmed","Review"]} rows={refs.map(x=>[x.referrerId,x.referredEntryId,x.confirmedAt?"Yes":"No",x.flagReason??"Clear"])}/></>}
else if(section==="Campaigns"){body=<><p>Only opted-in, confirmed entries are eligible. Opening this page never sends email; every send is an explicit admin action.</p><CampaignManager/></>}
else if(section==="Audit log"){const rows=await db.auditLog.findMany({orderBy:{createdAt:"desc"},take:100});body=<AdminTable heads={["Action","Target","Date"]} rows={rows.map(x=>[x.action,x.target??"—",x.createdAt.toISOString()])}/>}
else if(section==="Settings")body=<><div className="status-box"><h2>Campaign configuration</h2><p>Email and production site URLs are set through server environment variables.</p></div><AdminSettings/></>;
else body=<p>Manage campaign segments using role, category, verification, source, and consent filters.</p>;
return <div className="admin-wrap"><aside className="admin-side"><Link className="wordmark" href="/admin">SCENDEY<span>.</span></Link><nav className="admin-nav">{links.map(([l,u])=><Link key={u} href={u}>{l}</Link>)}</nav><form action="/api/admin/sign-out" method="post"><button className="button button-quiet button-small" style={{color:"white",marginTop:18}} formAction="/api/admin/sign-out">Sign out</button></form></aside><main className="admin-main"><p className="form-meta">Signed in as {admin.email}</p><h1>{section}</h1>{body}</main></div>}
function AdminTable({heads,rows}:{heads:string[];rows:string[][]}){return <div className="admin-table"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=>{const separator=c.indexOf("|");const href=separator>0?c.slice(0,separator):"";const label=separator>0?c.slice(separator+1):c;return <td key={j}>{href.startsWith("/admin/entries/")?<Link href={href}><u>{label}</u></Link>:c}</td>})}</tr>)}</tbody></table></div>}
function InviteCreator(){return <form action="/api/admin/invitations" method="post" className="form-wrap"><h2>Create an invitation link</h2><div className="form-grid"><div className="field"><label>Batch name</label><input name="batch" maxLength={80}/></div><div className="field"><label>Audience</label><select name="role"><option value="BRAND">Brand</option><option value="SHOPPER">Shopper</option></select></div></div><div className="field"><label>Maximum uses</label><input name="maxUses" type="number" min="1" max="500" defaultValue="1"/></div><button className="button button-dark">Create invite</button></form>}
