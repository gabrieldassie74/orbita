package app.nexus.mapa;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.PersistableBundle;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Cifra a chave da API com o Android Keystore e copia texto marcado como sensível. */
@CapacitorPlugin(name = "Secure")
public class SecurePlugin extends Plugin {
    private static final String ALIAS = "nexus-api-key";
    private static final String MODE = "AES/GCM/NoPadding";

    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return gen.generateKey();
    }

    @PluginMethod
    public void seal(PluginCall call) {
        try {
            Cipher cipher = Cipher.getInstance(MODE);
            cipher.init(Cipher.ENCRYPT_MODE, key());
            byte[] data = cipher.doFinal(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            JSObject out = new JSObject();
            out.put("data", Base64.encodeToString(data, Base64.NO_WRAP));
            out.put("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Falha ao proteger a chave");
        }
    }

    @PluginMethod
    public void open(PluginCall call) {
        try {
            Cipher cipher = Cipher.getInstance(MODE);
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(call.getString("iv", ""), Base64.NO_WRAP)));
            byte[] text = cipher.doFinal(Base64.decode(call.getString("data", ""), Base64.NO_WRAP));
            JSObject out = new JSObject();
            out.put("text", new String(text, StandardCharsets.UTF_8));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Falha ao ler a chave");
        }
    }

    @PluginMethod
    public void copySensitive(PluginCall call) {
        ClipData clip = ClipData.newPlainText("NEXUS", call.getString("text", ""));
        PersistableBundle extras = new PersistableBundle();
        // ClipDescription.EXTRA_IS_SENSITIVE (Android 13+): não mostra a prévia do conteúdo
        extras.putBoolean("android.content.extra.IS_SENSITIVE", true);
        ClipDescription description = clip.getDescription();
        description.setExtras(extras);
        ((ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(clip);
        call.resolve();
    }
}
