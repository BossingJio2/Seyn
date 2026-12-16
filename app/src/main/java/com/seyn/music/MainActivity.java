package com.seyn.music;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PictureInPictureParams;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Rational;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.*;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.util.concurrent.atomic.AtomicInteger;

public class MainActivity extends Activity {
    private final int DARK=Color.rgb(16,16,20), PANEL=Color.rgb(26,26,34), INK=Color.rgb(245,243,250), MUTED=Color.rgb(169,166,181), PURPLE=Color.rgb(188,160,255);
    private int bg=DARK,panel=PANEL,ink=INK,muted=MUTED,accent=PURPLE;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final AtomicInteger blocked=new AtomicInteger();
    private SharedPreferences prefs;
    private volatile boolean shields=true;
    private boolean light=false,loaded=false,playing=false,full=false,destroyed=false,historyEnabled=true;
    private String screen="home",currentUrl=MusicPolicy.HOME,track="Nothing playing",mediaState="";
    private String selectedBeforePip="web";
    private FrameLayout root,body,webFrame,fullFrame;
    private LinearLayout shell,header,nav,mini,nativePage,webBar;
    private WebView web;
    private TextView brand,subtitle,shieldLabel,nowTitle,nowSub,play,privacyCount,webAddress,saveIcon,progressText;
    private EditText search;
    private ProgressBar progress;
    private WebChromeClient.CustomViewCallback fullCallback;
    private JSONArray saved=new JSONArray(),history=new JSONArray();
    private final Runnable poll=new Runnable(){public void run(){if(destroyed)return;updateMedia();updateCount();handler.postDelayed(this,1200);}};

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        prefs=getSharedPreferences("seyn",MODE_PRIVATE);shields=prefs.getBoolean("shields",true);light=prefs.getBoolean("light",false);historyEnabled=prefs.getBoolean("historyEnabled",true);saved=read("saved");history=read("history");
        build();configureWeb();if(state!=null){Bundle wb=state.getBundle("web");if(wb!=null&&web.restoreState(wb)!=null){loaded=true;currentUrl=web.getUrl()==null?MusicPolicy.HOME:web.getUrl();show("web");}else show("home");}else show("home");handler.post(poll);
    }
    private int dp(float n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
    private GradientDrawable shape(int color,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;}
    private GradientDrawable gradient(int a,int b,int radius){GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{a,b});d.setCornerRadius(dp(radius));return d;}
    private LinearLayout column(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.HORIZONTAL);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
    private TextView label(String s,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setFontFeatureSettings("kern");if(bold)t.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));return t;}
    private TextView action(String s,Runnable run){TextView t=label(s,14,ink,true);t.setGravity(Gravity.CENTER);t.setPadding(dp(13),dp(10),dp(13),dp(10));t.setBackground(shape(panel,12));t.setMinHeight(dp(44));t.setOnClickListener(v->run.run());return t;}
    private void add(LinearLayout l,View v){l.addView(v,new LinearLayout.LayoutParams(-1,-2));}
    private void space(LinearLayout l,int height){View v=new View(this);l.addView(v,new LinearLayout.LayoutParams(1,dp(height)));}
    private void weight(LinearLayout l,View v){l.addView(v,new LinearLayout.LayoutParams(0,-2,1));}
    private void gap(LinearLayout l,int width){l.addView(new View(this),new LinearLayout.LayoutParams(dp(width),1));}
    private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}
    private void colors(){bg=light?Color.rgb(248,247,252):DARK;panel=light?Color.rgb(237,234,245):PANEL;ink=light?Color.rgb(30,24,42):INK;muted=light?Color.rgb(103,95,119):MUTED;accent=light?Color.rgb(105,64,196):PURPLE;getWindow().setStatusBarColor(bg);getWindow().setNavigationBarColor(bg);getWindow().getDecorView().setSystemUiVisibility(light?View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:0);}
    private void build(){
        colors();root=new FrameLayout(this);root.setBackgroundColor(bg);shell=column();root.addView(shell,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        header=row();header.setPadding(dp(18),dp(10),dp(12),dp(10));LinearLayout title=column();brand=label("seyn.",29,accent,true);subtitle=label("YOUR MUSIC, YOUR SPACE",10,muted,true);add(title,brand);add(title,subtitle);weight(header,title);shieldLabel=action("◇ Shields",()->show("settings"));header.addView(shieldLabel);add(shell,header);
        body=new FrameLayout(this);shell.addView(body,new LinearLayout.LayoutParams(-1,0,1));
        webFrame=new FrameLayout(this);body.addView(webFrame,new FrameLayout.LayoutParams(-1,-1));
        LinearLayout webCol=column();webFrame.addView(webCol,new FrameLayout.LayoutParams(-1,-1));webBar=row();webBar.setPadding(dp(8),0,dp(8),0);
        webBar.addView(action("‹",()->{if(web.canGoBack())web.goBack();else show("home");}));gap(webBar,4);
        webAddress=label("YouTube Music",11,muted,false);webAddress.setSingleLine();webAddress.setEllipsize(android.text.TextUtils.TruncateAt.END);weight(webBar,webAddress);
        saveIcon=action("♡",()->toggleSave());webBar.addView(saveIcon);gap(webBar,4);webBar.addView(action("↻",()->web.reload()));gap(webBar,4);TextView pip=action("▣",()->enterMini());pip.setContentDescription("Picture in picture");webBar.addView(pip);add(webCol,webBar);
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);progress.setVisibility(View.GONE);webCol.addView(progress,new LinearLayout.LayoutParams(-1,dp(2)));
        web=new WebView(this);web.setBackgroundColor(bg);webCol.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);nativePage=column();nativePage.setPadding(dp(18),dp(12),dp(18),dp(20));scroll.addView(nativePage,new ScrollView.LayoutParams(-1,-2));body.addView(scroll,new FrameLayout.LayoutParams(-1,-1));
        mini=row();mini.setPadding(dp(12),dp(8),dp(10),dp(8));mini.setBackground(shape(panel,14));TextView artwork=label("♫",24,accent,true);artwork.setGravity(Gravity.CENTER);artwork.setBackground(shape(bg,10));mini.addView(artwork,new LinearLayout.LayoutParams(dp(45),dp(45)));gap(mini,10);
        LinearLayout meta=column();nowTitle=label(track,14,ink,true);nowTitle.setSingleLine();nowTitle.setEllipsize(android.text.TextUtils.TruncateAt.END);nowSub=label("YouTube Music",11,muted,false);add(meta,nowTitle);add(meta,nowSub);weight(mini,meta);meta.setOnClickListener(v->resumeWeb());play=action("▶",()->toggleMedia());mini.addView(play);gap(mini,3);mini.addView(action("↗",()->resumeWeb()));LinearLayout.LayoutParams mp=new LinearLayout.LayoutParams(-1,-2);mp.setMargins(dp(10),dp(5),dp(10),dp(4));shell.addView(mini,mp);
        nav=row();nav.setPadding(dp(6),dp(3),dp(6),dp(4));add(shell,nav);refreshNav();
        fullFrame=new FrameLayout(this);fullFrame.setBackgroundColor(Color.BLACK);fullFrame.setVisibility(View.GONE);root.addView(fullFrame,new FrameLayout.LayoutParams(-1,-1));
    }
    @SuppressWarnings("SetJavaScriptEnabled") private void configureWeb(){
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);s.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,!shields);
        web.setDownloadListener((url,agent,disposition,mime,len)->toast("Downloads are not supported by Seyn."));
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return req.isForMainFrame()&&!MusicPolicy.allowed(req.getUrl().toString());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String u=req.getUrl().toString();
                if(req.isForMainFrame()&&!MusicPolicy.allowed(u))return denied();
                if(shields&&!req.isForMainFrame()&&MusicPolicy.blocked(u)){blocked.incrementAndGet();return denied();}
                return null;
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){if("about:blank".equals(url))return;if(!MusicPolicy.allowed(url)){v.stopLoading();return;}currentUrl=url;webAddress.setText(MusicPolicy.music(url)?"music.youtube.com":"Google account");progress.setVisibility(View.VISIBLE);updateSave();}
            @Override public void onPageFinished(WebView v,String url){progress.setVisibility(View.GONE);if(MusicPolicy.allowed(url)){currentUrl=url;updateSave();}}
            @Override public void doUpdateVisitedHistory(WebView v,String url,boolean reload){if(MusicPolicy.allowed(url)){currentUrl=url;updateSave();if(historyEnabled&&MusicPolicy.music(url)&&!reload&&(url.contains("/watch?")||url.contains("/playlist?")))remember(history,"history",url,v.getTitle());}}
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){if(req.isForMainFrame())toast("Unable to load. Check your connection or retry.");}
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,android.net.http.SslError error){h.cancel();toast("Secure connection failed.");}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView v,int n){progress.setProgress(n);progress.setVisibility(n==100?View.GONE:View.VISIBLE);}
            @Override public void onPermissionRequest(PermissionRequest r){r.deny();}
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){cb.onReceiveValue(null);return true;}
            @Override public void onShowCustomView(View view,CustomViewCallback cb){if(full){cb.onCustomViewHidden();return;}full=true;fullCallback=cb;fullFrame.addView(view,new FrameLayout.LayoutParams(-1,-1));fullFrame.setVisibility(View.VISIBLE);shell.setVisibility(View.GONE);getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);}
            @Override public void onHideCustomView(){exitFull();}
        });
    }
    private WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private void exitFull(){if(!full)return;full=false;fullFrame.removeAllViews();fullFrame.setVisibility(View.GONE);shell.setVisibility(View.VISIBLE);getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);if(fullCallback!=null){WebChromeClient.CustomViewCallback cb=fullCallback;fullCallback=null;cb.onCustomViewHidden();}}
    private void refreshNav(){nav.removeAllViews();String[] names={"Home","Search","Library","Player","Settings"},icons={"⌂","⌕","▤","♫","⚙"},pages={"home","search","library","web","settings"};for(int i=0;i<names.length;i++){final String p=pages[i];LinearLayout cell=column();cell.setGravity(Gravity.CENTER);cell.setPadding(0,dp(4),0,dp(3));int c=p.equals(screen)?accent:muted;TextView icon=label(icons[i],23,c,true),name=label(names[i],10,c,true);cell.addView(icon);cell.addView(name);cell.setContentDescription(names[i]);cell.setOnClickListener(v->{if(p.equals("web"))resumeWeb();else show(p);});nav.addView(cell,new LinearLayout.LayoutParams(0,dp(55),1));}}
    private void show(String page){screen=page;boolean w=page.equals("web");webFrame.setVisibility(w?View.VISIBLE:View.GONE);((View)nativePage.getParent()).setVisibility(w?View.GONE:View.VISIBLE);mini.setVisibility(loaded?View.VISIBLE:View.GONE);refreshNav();if(!w)renderNative();}
    private void resumeWeb(){if(!loaded)open(MusicPolicy.HOME);else show("web");}
    private void open(String url){if(!MusicPolicy.allowed(url)){toast("Only YouTube Music is supported.");return;}loaded=true;currentUrl=url;show("web");web.loadUrl(url);}
    private void section(String s){space(nativePage,22);add(nativePage,label(s,22,ink,true));space(nativePage,10);}
    private void card(String title,String desc,int a,int b,Runnable run){LinearLayout l=column();l.setPadding(dp(18),dp(17),dp(18),dp(17));l.setBackground(gradient(a,b,20));TextView t=label(title,24,Color.WHITE,true);add(l,t);space(l,6);add(l,label(desc,13,Color.rgb(241,232,255),false));l.setOnClickListener(v->run.run());add(nativePage,l);space(nativePage,10);}
    private void link(String title,String desc,String url){LinearLayout r=row();r.setPadding(dp(12),dp(11),dp(12),dp(11));r.setBackground(shape(panel,13));TextView i=label("♫",23,accent,true);r.addView(i,new LinearLayout.LayoutParams(dp(36),-2));LinearLayout text=column();add(text,label(title,15,ink,true));if(!desc.isEmpty())add(text,label(desc,12,muted,false));weight(r,text);TextView arrow=label("›",22,muted,false);r.addView(arrow);r.setOnClickListener(v->open(url));add(nativePage,r);space(nativePage,7);}
    private void searchBox(){LinearLayout r=row();r.setPadding(dp(10),dp(3),dp(5),dp(3));r.setBackground(shape(panel,15));search=new EditText(this);search.setSingleLine(true);search.setTextColor(ink);search.setHintTextColor(muted);search.setHint("Songs, artists, albums");search.setTextSize(15);search.setBackgroundColor(Color.TRANSPARENT);search.setImeOptions(EditorInfo.IME_ACTION_SEARCH);search.setInputType(android.text.InputType.TYPE_CLASS_TEXT);weight(r,search);r.addView(action("Search",()->submit()));search.setOnEditorActionListener((v,id,event)->{if(id==EditorInfo.IME_ACTION_SEARCH){submit();return true;}return false;});add(nativePage,r);}
    private void submit(){String url=MusicPolicy.destination(search.getText().toString());if(url==null){toast("Enter a song or YouTube Music link.");return;}((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(search.getWindowToken(),0);open(url);}
    private void renderNative(){nativePage.removeAllViews();
        if(screen.equals("home")){
            add(nativePage,label("Music",36,ink,true));add(nativePage,label("Find your next favorite.",15,muted,false));space(nativePage,18);searchBox();section("Made for your mood");
            card("Your music, your way","Open personalized recommendations on YouTube Music",Color.rgb(108,49,194),Color.rgb(47,29,100),()->open(MusicPolicy.HOME));
            card("Explore new sounds","New releases, charts and genres",Color.rgb(184,53,110),Color.rgb(102,31,105),()->open(MusicPolicy.HOME+"explore"));
            section("Quick access");link("Liked songs","Your YouTube Music favorites",MusicPolicy.HOME+"playlist?list=LM");link("Playlists","Your official playlists",MusicPolicy.HOME+"library/playlists");link("New releases","Browse the official music catalog",MusicPolicy.HOME+"explore");
            if(history.length()>0){section("Recently visited");renderEntries(history,"history",5);}
        }else if(screen.equals("search")){
            add(nativePage,label("Search",36,ink,true));space(nativePage,14);searchBox();section("Browse by mood");
            String[] moods={"Chill","Workout","OPM","Acoustic","Focus","Pop","Hip-hop","Jazz"};for(String m:moods)link(m,"Search YouTube Music",MusicPolicy.destination(m));
        }else if(screen.equals("library")){
            add(nativePage,label("Favorites",36,ink,true));add(nativePage,label("Your music collection",14,muted,false));section("YouTube Music");
            link("Library","Saved music and albums",MusicPolicy.HOME+"library");link("Liked songs","Your likes",MusicPolicy.HOME+"playlist?list=LM");link("Playlists","Your collections",MusicPolicy.HOME+"library/playlists");link("History","Account listening history",MusicPolicy.HOME+"history");section("Saved in Seyn");if(saved.length()==0)add(nativePage,label("Tap the heart in the player to save a page.",14,muted,false));else renderEntries(saved,"saved",100);
            section("Recently visited");if(history.length()==0)add(nativePage,label("No recent music pages.",14,muted,false));else renderEntries(history,"history",25);
        }else if(screen.equals("settings")){
            add(nativePage,label("Settings",36,ink,true));section("Privacy");
            toggle("Ad & tracker shields","Blocks requests to "+MusicPolicy.ruleCount()+" known advertising and tracking domains; disables third-party cookies.",shields,checked->{shields=checked;prefs.edit().putBoolean("shields",checked).apply();CookieManager.getInstance().setAcceptThirdPartyCookies(web,!checked);if(loaded)web.reload();updateCount();});
            privacyCount=label("0 requests blocked this session",16,accent,true);add(nativePage,privacyCount);updateCount();
            toggle("Local listening history","Save recently visited music pages on this device.",historyEnabled,checked->{historyEnabled=checked;prefs.edit().putBoolean("historyEnabled",checked).apply();});
            add(nativePage,action("Clear local history",()->{history=new JSONArray();persist("history",history);toast("History cleared.");}));space(nativePage,8);
            add(nativePage,action("Clear website data & sign out",()->new AlertDialog.Builder(this).setTitle("Clear site data?").setMessage("This clears cookies, cache and web storage. Local saved links are kept.").setNegativeButton("Cancel",null).setPositiveButton("Clear",(d,w)->{web.stopLoading();web.loadUrl("about:blank");CookieManager.getInstance().removeAllCookies(ok->CookieManager.getInstance().flush());WebStorage.getInstance().deleteAllData();web.clearCache(true);web.clearHistory();loaded=false;currentUrl=MusicPolicy.HOME;track="Nothing playing";playing=false;nowTitle.setText(track);nowSub.setText("YouTube Music");play.setText("▶");show("home");toast("Site data cleared.");}).show()));
            section("Appearance");toggle("Light theme","Change Seyn's native interface.",light,checked->{light=checked;prefs.edit().putBoolean("light",checked).apply();applyTheme();});
            section("About Seyn");add(nativePage,label("Version 1.0.0 • Android\nIndependent YouTube Music browser. No Seyn advertising or analytics SDKs. Domain filtering is best effort; in-stream ads may remain. Google sign-in, background audio and playback features depend on the service and device.",14,muted,false));space(nativePage,10);
            add(nativePage,action("Open YouTube Music externally",()->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(MusicPolicy.HOME)));}catch(Exception e){toast("No external browser found.");}}));
        }
    }
    private interface Change{void set(boolean checked);}
    private void toggle(String title,String desc,boolean value,Change change){LinearLayout r=row();r.setPadding(0,dp(12),0,dp(12));LinearLayout c=column();add(c,label(title,16,ink,true));add(c,label(desc,12,muted,false));weight(r,c);Switch s=new Switch(this);s.setChecked(value);s.setOnCheckedChangeListener((v,on)->change.set(on));r.addView(s);add(nativePage,r);}
    private void applyTheme(){colors();root.setBackgroundColor(bg);brand.setTextColor(accent);subtitle.setTextColor(muted);shieldLabel.setTextColor(ink);shieldLabel.setBackground(shape(panel,12));mini.setBackground(shape(panel,14));nowTitle.setTextColor(ink);nowSub.setTextColor(muted);play.setTextColor(ink);play.setBackground(shape(panel,12));refreshNav();renderNative();}
    private JSONArray read(String key){try{return new JSONArray(prefs.getString(key,"[]"));}catch(Exception e){return new JSONArray();}}
    private void persist(String key,JSONArray a){prefs.edit().putString(key,a.toString()).apply();}
    private void remember(JSONArray arr,String key,String url,String title){try{JSONArray n=new JSONArray();JSONObject item=new JSONObject();item.put("url",url);item.put("title",title==null||title.isEmpty()?"YouTube Music":title);n.put(item);for(int i=0;i<arr.length()&&n.length()<100;i++){JSONObject x=arr.optJSONObject(i);if(x!=null&&!url.equals(x.optString("url")))n.put(x);}if(key.equals("saved"))saved=n;else history=n;persist(key,n);}catch(Exception e){toast("Could not save this page.");}}
    private boolean contains(JSONArray a,String url){for(int i=0;i<a.length();i++){JSONObject o=a.optJSONObject(i);if(o!=null&&url.equals(o.optString("url")))return true;}return false;}
    private void remove(String key,String url){JSONArray a=key.equals("saved")?saved:history,n=new JSONArray();for(int i=0;i<a.length();i++){JSONObject o=a.optJSONObject(i);if(o!=null&&!url.equals(o.optString("url")))n.put(o);}if(key.equals("saved"))saved=n;else history=n;persist(key,n);}
    private void toggleSave(){if(!MusicPolicy.music(currentUrl)){toast("Open a music page first.");return;}if(contains(saved,currentUrl)){remove("saved",currentUrl);toast("Removed from favorites.");}else{remember(saved,"saved",currentUrl,web.getTitle());toast("Saved to favorites.");}updateSave();}
    private void updateSave(){saveIcon.setText(contains(saved,currentUrl)?"♥":"♡");}
    private void renderEntries(JSONArray a,String key,int max){for(int i=0;i<Math.min(a.length(),max);i++){JSONObject o=a.optJSONObject(i);if(o==null||!MusicPolicy.music(o.optString("url")))continue;String u=o.optString("url");LinearLayout r=row();TextView t=action(o.optString("title","Music page"),()->open(u));t.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);t.setSingleLine();t.setEllipsize(android.text.TextUtils.TruncateAt.END);weight(r,t);gap(r,5);r.addView(action("×",()->{remove(key,u);renderNative();}));add(nativePage,r);space(nativePage,5);}}
    private void updateCount(){shieldLabel.setText(shields?"◇ "+blocked.get():"◇ Off");if(privacyCount!=null)privacyCount.setText(blocked.get()+" requests blocked this session");}
    private void updateMedia(){if(!loaded||!MusicPolicy.music(web.getUrl()==null?"":web.getUrl()))return;
        web.evaluateJavascript("(()=>{const m=[...document.querySelectorAll('video,audio')].find(v=>!v.paused)||document.querySelector('video,audio');const md=navigator.mediaSession&&navigator.mediaSession.metadata;return JSON.stringify({title:md&&md.title||document.title,artist:md&&md.artist||'',playing:!!m&&!m.paused&&!m.ended,has:!!m})})()",value->{if(destroyed)return;try{Object obj=new org.json.JSONTokener(value).nextValue();if(!(obj instanceof String))return;JSONObject o=new JSONObject((String)obj);playing=o.optBoolean("playing");track=o.optString("title","YouTube Music");nowTitle.setText(track);nowSub.setText(o.optString("artist").isEmpty()?(playing?"Playing • YouTube Music":"YouTube Music"):o.optString("artist"));play.setText(playing?"Ⅱ":"▶");}catch(Exception ignored){}});
    }
    private void toggleMedia(){if(!loaded||!MusicPolicy.music(currentUrl)){resumeWeb();return;}web.evaluateJavascript("(()=>{const m=[...document.querySelectorAll('video,audio')].find(v=>!v.paused)||document.querySelector('video,audio');if(!m)return false;if(m.paused){m.play().catch(()=>{});}else m.pause();return true;})()",r->{if(!"true".equals(r))toast("Choose a song in YouTube Music first.");});}
    private void enterMini(){if(!loaded||!getPackageManager().hasSystemFeature("android.software.picture_in_picture")){toast("Picture-in-picture is not available.");return;}selectedBeforePip=screen;show("web");try{boolean ok=enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(16,9)).build());if(!ok)toast("Allow picture-in-picture in Android settings.");}catch(Exception e){toast("Picture-in-picture is unavailable.");}}
    @Override public void onPictureInPictureModeChanged(boolean inPip,Configuration config){super.onPictureInPictureModeChanged(inPip,config);header.setVisibility(inPip?View.GONE:View.VISIBLE);nav.setVisibility(inPip?View.GONE:View.VISIBLE);mini.setVisibility(inPip||!loaded?View.GONE:View.VISIBLE);webBar.setVisibility(inPip?View.GONE:View.VISIBLE);if(!inPip&&!full)show(selectedBeforePip);}
    @Override public void onBackPressed(){if(full){exitFull();return;}if(screen.equals("web")&&web.canGoBack()){web.goBack();return;}if(!screen.equals("home")){show("home");return;}super.onBackPressed();}
    @Override protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);if(loaded){Bundle b=new Bundle();web.saveState(b);out.putBundle("web",b);}}
    @Override protected void onPause(){super.onPause();CookieManager.getInstance().flush();}
    @Override protected void onDestroy(){destroyed=true;handler.removeCallbacks(poll);web.stopLoading();web.destroy();super.onDestroy();}
}
