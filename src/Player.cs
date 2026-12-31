using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace DoubaoSplash {
    internal sealed class FirstFrame : Control {
        readonly Image dots;
        internal FirstFrame() {
            Dock=DockStyle.Fill;
            DoubleBuffered=true;
            ResizeRedraw=true;
            using(var stream=typeof(FirstFrame).Assembly.GetManifestResourceStream("First.png"))
            using(var source=Image.FromStream(stream)) dots=new Bitmap(source);
        }
        protected override void OnPaintBackground(PaintEventArgs e) {
            if(Height<1 || Width<1) return;
            using(var gradient=new LinearGradientBrush(new PointF(Width*.4f,0),new PointF(Width*.52f,Height),
                    Color.FromArgb(252,252,253),Color.FromArgb(238,238,241))) {
                gradient.InterpolationColors=new ColorBlend {
                    Positions=new[]{0f,.43f,1f},
                    Colors=new[]{Color.FromArgb(252,252,253),Color.FromArgb(248,249,250),Color.FromArgb(238,238,241)}
                };
                e.Graphics.FillRectangle(gradient,ClientRectangle);
            }
            float k=Math.Min(Width,Height)/1440f;
            e.Graphics.InterpolationMode=InterpolationMode.HighQualityBicubic;
            e.Graphics.DrawImage(dots,(Width-dots.Width*k)/2,(Height-dots.Height*k)/2,dots.Width*k,dots.Height*k);
        }
        protected override void Dispose(bool disposing) {
            if(disposing) dots.Dispose();
            base.Dispose(disposing);
        }
    }

    internal sealed class Player : Form {
        const string Origin="https://splash.invalid/";
        readonly Session session;
        readonly Timer watchdog=new Timer{Interval=100};
        readonly WebView2 view;
        readonly FirstFrame cover;
        readonly byte[] html;
        long deadline;
        bool closing;
        internal Player(Session s) {
            session=s;
            html=Program.Resource();
            Text=Program.Title;
            Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor=Color.FromArgb(248,249,250);
            StartPosition=FormStartPosition.Manual;
            AutoScaleMode=AutoScaleMode.None;
            var screen=Screen.FromPoint(Cursor.Position);
            if(s.Windowed) {
                var r=screen.WorkingArea;
                ClientSize=new Size(Math.Min(960,r.Width),Math.Min(540,r.Height));
                Location=new Point(r.Left+(r.Width-Width)/2,r.Top+(r.Height-Height)/2);
            } else {
                FormBorderStyle=FormBorderStyle.None;
                Bounds=screen.Bounds;
                TopMost=true;
                ShowInTaskbar=false;
            }
            KeyPreview=true;
            view=new WebView2 { Dock=DockStyle.Fill, DefaultBackgroundColor=BackColor };
            Controls.Add(view);
            cover=new FirstFrame();
            cover.MouseDown+=delegate { Finish(true,"skip"); };
            Controls.Add(cover);
            cover.BringToFront();
            watchdog.Tick+=delegate {
                if(session.Clock.ElapsedMilliseconds>=deadline) Finish(false,"timeout");
            };
        }

        protected override async void OnShown(EventArgs e) {
            base.OnShown(e);
            deadline=session.Clock.ElapsedMilliseconds+6500;
            watchdog.Start();
            try {
                var profile=Path.Combine(Target.Data,"Player");
                var env=await CoreWebView2Environment.CreateAsync(null,profile);
                if(closing)return;
                await view.EnsureCoreWebView2Async(env);
                if(closing)return;
                var web=view.CoreWebView2;
                web.Settings.AreDevToolsEnabled=false;
                web.Settings.AreDefaultContextMenusEnabled=false;
                web.Settings.AreBrowserAcceleratorKeysEnabled=false;
                web.Settings.IsZoomControlEnabled=false;
                web.Settings.IsStatusBarEnabled=false;
                web.Settings.IsBuiltInErrorPageEnabled=false;
                web.Settings.AreHostObjectsAllowed=false;
                web.Settings.IsWebMessageEnabled=true;
                web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
                web.WebResourceRequested+=(sender,request)=>{
                    if(request.Request.Uri==Origin && request.Request.Method=="GET" &&
                       request.ResourceContext==CoreWebView2WebResourceContext.Document) {
                        request.Response=env.CreateWebResourceResponse(new MemoryStream(html,false),200,"OK",
                            "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                    } else {
                        request.Response=env.CreateWebResourceResponse(null,403,"Blocked","");
                    }
                };
                web.NavigationStarting+=(sender,n)=>{ if (n.Uri!=Origin) n.Cancel=true; };
                web.NavigationCompleted+=(sender,n)=>{
                    if(!n.IsSuccess) Finish(false,"navigation: "+n.WebErrorStatus);
                };
                web.NewWindowRequested+=(sender,n)=>{ n.Handled=true; };
                web.PermissionRequested+=(sender,p)=>{ p.State=CoreWebView2PermissionState.Deny; };
                web.ProcessFailed+=(sender,f)=>Finish(false,"renderer: "+f.ProcessFailedKind);
                web.WebMessageReceived+=(sender,m)=>{
                    if(closing || m.Source!=Origin)return;
                    string msg;
                    try {msg=m.TryGetWebMessageAsString();} catch{return;}
                    switch(msg){
                        case "started":
                            if(!session.Started) {
                                cover.Hide();
                                view.Focus();
                                session.Note("playing");
                                deadline=session.Clock.ElapsedMilliseconds+10000;
                                session.Dispatch();
                                if(session.OpenError!=null) Finish(false,"target unavailable");
                            }
                            break;
                        case "ended": case "skip": case "reduced": Finish(true,msg);break;
                        case "failed": Finish(false,msg);break;
                    }
                };
                view.Focus();
                session.Note("renderer ready");
                web.Navigate(Origin);
            } catch(Exception ex) { Finish(false,"player: "+ex.GetType().Name); }
        }
        protected override bool ProcessCmdKey(ref Message msg, Keys key) {
            if(key==Keys.Escape || key==Keys.Space || key==Keys.Enter){ Finish(true,"skip");return true; }
            return base.ProcessCmdKey(ref msg,key);
        }
        void Finish(bool ok,string reason) {
            if(closing || IsDisposed)return;
            closing=true;
            session.Successful=ok;
            session.Note(reason);
            watchdog.Stop();
            // Never dispose a WebView2 controller during one of its own callbacks.
            BeginInvoke(new Action(Close));
        }
        protected override void OnFormClosing(FormClosingEventArgs e) {
            if(!closing) {
                session.Successful=true;
                session.Note("closed");
                closing=true;
            }
            watchdog.Stop();
            // Closing an early splash should still open the requested destination.
            if(e.CloseReason!=CloseReason.WindowsShutDown)session.Dispatch();
            else session.Started=true;
            base.OnFormClosing(e);
        }
        protected override void Dispose(bool disposing) {
            if(disposing){ closing=true;watchdog.Dispose(); }
            base.Dispose(disposing);
        }
    }
}
