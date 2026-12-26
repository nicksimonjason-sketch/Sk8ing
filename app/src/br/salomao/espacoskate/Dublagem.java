package br.salomao.espacoskate;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.CookieManager;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/** Faz os vídeos do YouTube falarem português: veja assets/dublar.js. */
class Dublagem {
    interface Tela { void estado(String texto, boolean temVoz, boolean vozLigada); }

    private static final int INTERVALO = 300;
    private final Context ctx;
    private final WebView web;
    private final Tela tela;
    private final Handler relogio = new Handler(Looper.getMainLooper());
    private final AtomicInteger fila = new AtomicInteger();
    private final String script;
    private TextToSpeech voz;
    private Boolean vozPronta; // null enquanto o Android carrega a voz
    private boolean ligada, rodando, falando;

    Dublagem(Context ctx, WebView web, Tela tela) {
        this.ctx = ctx;
        this.web = web;
        this.tela = tela;
        script = asset("dublar.js");
        ligada = ctx.getSharedPreferences("dublagem", 0).getBoolean("voz", true);
        CookieManager c = CookieManager.getInstance();
        String atuais = c.getCookie("https://www.youtube.com");
        if (atuais == null || !atuais.contains("PREF="))
            c.setCookie("https://www.youtube.com", "PREF=hl=pt-BR&gl=BR; Domain=.youtube.com; Path=/; Secure; Max-Age=31536000");
        voz = new TextToSpeech(ctx, s -> relogio.post(() -> prepararVoz(s)));
    }

    private void prepararVoz(int status) {
        if (voz == null) return;
        vozPronta = status == TextToSpeech.SUCCESS
                && voz.setLanguage(new Locale("pt", "BR")) >= TextToSpeech.LANG_AVAILABLE;
        avisarVoz();
        if (!vozPronta) return;
        voz.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { fila.decrementAndGet(); }
            @Override public void onError(String id) { fila.decrementAndGet(); }
            @Override public void onStop(String id, boolean interrompida) { fila.decrementAndGet(); }
        });
    }

    private String asset(String nome) {
        try (InputStream in = ctx.getAssets().open(nome)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static boolean youtube(String url) {
        String h = url == null ? null : Uri.parse(url).getHost();
        return h != null && (h.equals("youtube.com") || h.endsWith(".youtube.com"));
    }

    private final Runnable passo = new Runnable() {
        @Override public void run() {
            if (!rodando) return;
            relogio.postDelayed(this, INTERVALO);
            if (!youtube(web.getUrl())) { tela.estado(null, false, false); return; }
            web.evaluateJavascript("window.__sk8?__sk8.passo():'novo'", r -> {
                if (rodando) receber(r);
            });
        }
    };

    private void receber(String r) {
        try {
            Object v = new JSONTokener(r).nextValue();
            if ("novo".equals(v)) {
                web.evaluateJavascript(script, x -> avisarVoz());
                return;
            }
            JSONObject o = new JSONObject((String) v);
            String e = o.getString("estado");
            boolean narrar = e.equals("narrar"), pode = Boolean.TRUE.equals(vozPronta);
            if (narrar && ligada && pode && o.getBoolean("tocando")) falar(o.getJSONArray("falas"));
            else calar();
            tela.estado(texto(e, pode), narrar && pode, ligada);
        } catch (Exception ignorada) {
            // A página está trocando: tenta de novo no próximo passo.
        }
    }

    private String texto(String e, boolean pode) {
        switch (e) {
            case "espera": return "Procurando o áudio em português…";
            case "dublado": return "Dublado em português pelo YouTube";
            case "portugues": return "Vídeo em português";
            case "nada": return "O YouTube não oferece dublagem nem legenda neste vídeo";
            case "narrar":
                if (!pode && vozPronta != null) return "Legenda em português. Para ouvir narrado, instale a voz em português nas configurações do celular";
                return ligada && pode ? "Sem dublagem no YouTube: narrado pela voz do celular" : "Legenda em português";
            default: return null;
        }
    }

    private void falar(JSONArray falas) throws Exception {
        for (int i = 0; i < falas.length(); i++) {
            // Acelera quando a narração atrasa; se atrasar demais, pula para o trecho atual.
            boolean pular = fila.get() > 5;
            voz.setSpeechRate(fila.get() > 2 ? 1.6f : fila.get() > 0 ? 1.35f : 1.15f);
            fila.incrementAndGet();
            falando = true;
            if (voz.speak(falas.getString(i), pular ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, "f" + System.nanoTime()) != TextToSpeech.SUCCESS)
                fila.decrementAndGet();
        }
    }

    private void calar() {
        if (!falando) return;
        falando = false;
        voz.stop();
    }

    /** O som original só abaixa quando há mesmo uma voz para narrar. */
    private void avisarVoz() {
        web.evaluateJavascript("window.__sk8&&__sk8.voz(" + (ligada && !Boolean.FALSE.equals(vozPronta)) + ")", null);
    }

    void alternarVoz() {
        ligada = !ligada;
        ctx.getSharedPreferences("dublagem", 0).edit().putBoolean("voz", ligada).apply();
        calar();
        avisarVoz();
    }

    void iniciar() {
        if (rodando) return;
        rodando = true;
        relogio.post(passo);
    }

    void pausar() {
        rodando = false;
        relogio.removeCallbacks(passo);
        calar();
    }

    void encerrar() {
        pausar();
        voz.shutdown();
        voz = null;
    }
}
