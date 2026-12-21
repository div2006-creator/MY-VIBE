package com.vibe.music;

import android.Manifest;
import android.content.Intent;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;

@CapacitorPlugin(
    name = "VibeVoice",
    permissions = {
        @Permission(
            strings = { Manifest.permission.RECORD_AUDIO },
            alias = "microphone"
        )
    }
)
public class VibeVoicePlugin extends Plugin {

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer speechRecognizer;
    private boolean isListening = false;

    private TextToSpeech textToSpeech;
    private boolean ttsReady = false;

    private volatile boolean isClapMonitoring = false;
    private Thread clapThread;
    private AudioRecord audioRecord;

    @Override
    public void load() {
        super.load();
        initTts();
    }

    private void initTts() {
        mainHandler.post(() -> {
            if (textToSpeech != null) return;
            textToSpeech = new TextToSpeech(getContext(), status -> {
                if (status == TextToSpeech.SUCCESS) {
                    ttsReady = true;
                    textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {
                            JSObject ev = new JSObject();
                            ev.put("speaking", true);
                            notifyListeners("ttsState", ev);
                        }

                        @Override
                        public void onDone(String utteranceId) {
                            JSObject ev = new JSObject();
                            ev.put("speaking", false);
                            notifyListeners("ttsState", ev);
                        }

                        @Override
                        public void onError(String utteranceId) {
                            JSObject ev = new JSObject();
                            ev.put("speaking", false);
                            notifyListeners("ttsState", ev);
                        }
                    });
                }
            });
        });
    }

    @PluginMethod
    public void checkMicPermission(PluginCall call) {
        PermissionState state = getPermissionState("microphone");
        JSObject res = new JSObject();
        res.put("granted", state == PermissionState.GRANTED);
        res.put("state", state.toString().toLowerCase(Locale.US));
        call.resolve(res);
    }

    @PluginMethod
    public void requestMicPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject res = new JSObject();
            res.put("granted", true);
            res.put("state", "granted");
            call.resolve(res);
            return;
        }
        requestPermissionForAlias("microphone", call, "micPermissionCallback");
    }

    @PermissionCallback
    private void micPermissionCallback(PluginCall call) {
        PermissionState state = getPermissionState("microphone");
        JSObject res = new JSObject();
        res.put("granted", state == PermissionState.GRANTED);
        res.put("state", state.toString().toLowerCase(Locale.US));
        call.resolve(res);
    }

    @PluginMethod
    public void isSpeechAvailable(PluginCall call) {
        mainHandler.post(() -> {
            boolean available = SpeechRecognizer.isRecognitionAvailable(getContext());
            JSObject res = new JSObject();
            res.put("available", available);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void startListening(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission not granted");
            return;
        }

        final String language = call.getString("language", "en-IN");
        final boolean partialResults = Boolean.TRUE.equals(call.getBoolean("partialResults", true));

        mainHandler.post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("Speech recognition service unavailable on this device");
                return;
            }

            destroyRecognizerOnMainThread();

            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {
                    isListening = true;
                    JSObject ev = new JSObject();
                    ev.put("state", "listening");
                    notifyListeners("voiceState", ev);
                }

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onRmsChanged(float rmsdB) {
                    JSObject ev = new JSObject();
                    ev.put("rms", rmsdB);
                    notifyListeners("voiceRms", ev);
                }

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {
                    isListening = false;
                    JSObject ev = new JSObject();
                    ev.put("state", "processing");
                    notifyListeners("voiceState", ev);
                }

                @Override
                public void onError(int error) {
                    isListening = false;
                    JSObject ev = new JSObject();
                    ev.put("code", error);
                    ev.put("message", mapRecognizerError(error));
                    notifyListeners("voiceError", ev);
                    destroyRecognizerOnMainThread();
                }

                @Override
                public void onResults(Bundle results) {
                    isListening = false;
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String transcript = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
                    JSObject ev = new JSObject();
                    ev.put("transcript", transcript);
                    ev.put("isFinal", true);
                    notifyListeners("voiceResult", ev);
                    destroyRecognizerOnMainThread();
                }

                @Override
                public void onPartialResults(Bundle partial) {
                    ArrayList<String> matches = partial.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty()) {
                        JSObject ev = new JSObject();
                        ev.put("transcript", matches.get(0));
                        ev.put("isFinal", false);
                        notifyListeners("voicePartial", ev);
                    }
                }

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partialResults);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());

            try {
                speechRecognizer.startListening(intent);
                call.resolve();
            } catch (Exception ex) {
                destroyRecognizerOnMainThread();
                call.reject("Unable to start speech recognizer: " + ex.getMessage());
            }
        });
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        mainHandler.post(() -> {
            if (speechRecognizer != null && isListening) {
                try {
                    speechRecognizer.stopListening();
                } catch (Exception ignored) {}
            }
            isListening = false;
            call.resolve();
        });
    }

    @PluginMethod
    public void cancelListening(PluginCall call) {
        mainHandler.post(() -> {
            destroyRecognizerOnMainThread();
            isListening = false;
            call.resolve();
        });
    }

    private void destroyRecognizerOnMainThread() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {}
            speechRecognizer = null;
        }
    }

    private String mapRecognizerError(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_AUDIO:
                return "Audio recording error";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "Microphone permission denied";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "Speech recognizer network timeout";
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "No speech matched";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "No speech detected";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                return "Speech recognizer busy";
            default:
                return "Speech recognition unavailable";
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        final String text = call.getString("text", "");
        final String language = call.getString("language", "en-IN");
        if (text == null || text.trim().isEmpty()) {
            call.resolve();
            return;
        }

        mainHandler.post(() -> {
            if (textToSpeech == null) {
                initTts();
                call.resolve();
                return;
            }
            if (!ttsReady) {
                call.resolve();
                return;
            }

            try {
                Locale locale = "hi-IN".equals(language)
                    ? new Locale("hi", "IN")
                    : ("en-US".equals(language) ? Locale.US : new Locale("en", "IN"));
                textToSpeech.setLanguage(locale);
                textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, UUID.randomUUID().toString());
            } catch (Exception ignored) {}
            call.resolve();
        });
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        mainHandler.post(() -> {
            if (textToSpeech != null) {
                try {
                    textToSpeech.stop();
                } catch (Exception ignored) {}
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void startClapMonitor(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission not granted");
            return;
        }

        final String sensitivity = call.getString("sensitivity", "medium");
        final int windowMs = Math.min(1100, Math.max(400, call.getInt("windowMs", 750)));

        stopClapMonitorInternal();

        final int sampleRate = 16000;
        final int minBuf = AudioRecord.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        );
        if (minBuf <= 0) {
            call.reject("AudioRecord unsupported on this device");
            return;
        }

        final int frameSize = 512; // ~32ms frames
        final int bufferBytes = Math.max(minBuf, frameSize * 4);

        try {
            audioRecord = new AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                bufferBytes
            );
            if (audioRecord.getState() != AudioRecord.STATE_INITIALIZED) {
                audioRecord.release();
                audioRecord = null;
                call.reject("Failed to initialize microphone stream");
                return;
            }
            audioRecord.startRecording();
        } catch (SecurityException se) {
            call.reject("Microphone permission denied");
            return;
        } catch (Exception ex) {
            call.reject("Unable to start clap detection: " + ex.getMessage());
            return;
        }

        final double peakThreshold = "high".equals(sensitivity) ? 0.16 : ("low".equals(sensitivity) ? 0.34 : 0.23);
        final double ratioThreshold = "high".equals(sensitivity) ? 3.2 : ("low".equals(sensitivity) ? 5.0 : 4.0);

        isClapMonitoring = true;
        clapThread = new Thread(() -> {
            short[] buffer = new short[frameSize];
            double ambientFloor = 0.025;
            long firstClapTs = 0L;
            boolean sawQuietAfterFirstClap = false;
            long lastPeakTs = -10000L;
            long lastTriggerTs = -10000L;
            int sustainedHighFrames = 0;

            while (isClapMonitoring && audioRecord != null) {
                int read = audioRecord.read(buffer, 0, frameSize);
                if (read <= 0) continue;

                double sumSq = 0.0;
                double peak = 0.0;
                for (int i = 0; i < read; i++) {
                    double norm = Math.abs(buffer[i] / 32768.0);
                    if (norm > peak) peak = norm;
                    sumSq += norm * norm;
                }
                double rms = Math.sqrt(sumSq / read);
                double crestFactor = peak / Math.max(rms, 0.001);
                long now = System.currentTimeMillis();

                // Steady loud music stays elevated continuously; genuine claps spike cleanly and decay
                if (rms > peakThreshold * 0.55) {
                    sustainedHighFrames++;
                } else {
                    sustainedHighFrames = Math.max(0, sustainedHighFrames - 1);
                    if (firstClapTs > 0 && (now - firstClapTs) >= 60) {
                        sawQuietAfterFirstClap = true;
                    }
                }

                boolean isSharpTransient =
                    peak >= peakThreshold &&
                    crestFactor >= 2.05 &&
                    rms >= ambientFloor * ratioThreshold &&
                    sustainedHighFrames <= 3 &&
                    (now - lastPeakTs) >= 150 &&
                    (now - lastTriggerTs) >= 1800;

                if (isSharpTransient) {
                    lastPeakTs = now;
                    if (firstClapTs > 0 && sawQuietAfterFirstClap && (now - firstClapTs) >= 170 && (now - firstClapTs) <= windowMs) {
                        firstClapTs = 0L;
                        sawQuietAfterFirstClap = false;
                        lastTriggerTs = now;
                        JSObject ev = new JSObject();
                        ev.put("timestamp", now);
                        ev.put("peak", peak);
                        notifyListeners("clapDetected", ev);
                    } else {
                        firstClapTs = now;
                        sawQuietAfterFirstClap = false;
                    }
                }

                if (firstClapTs > 0 && (now - firstClapTs) > windowMs) {
                    firstClapTs = 0L;
                    sawQuietAfterFirstClap = false;
                }

                // Update adaptive background floor slowly
                ambientFloor = (ambientFloor * 0.96) + (Math.min(rms, 0.25) * 0.04);
                if (ambientFloor < 0.01) ambientFloor = 0.01;
            }
        }, "VibeClapMonitor");
        clapThread.start();
        call.resolve();
    }

    @PluginMethod
    public void stopClapMonitor(PluginCall call) {
        stopClapMonitorInternal();
        call.resolve();
    }

    private void stopClapMonitorInternal() {
        isClapMonitoring = false;
        if (clapThread != null) {
            try {
                clapThread.join(250);
            } catch (InterruptedException ignored) {}
            clapThread = null;
        }
        if (audioRecord != null) {
            try {
                audioRecord.stop();
            } catch (Exception ignored) {}
            try {
                audioRecord.release();
            } catch (Exception ignored) {}
            audioRecord = null;
        }
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        // Privacy & battery safeguard: stop continuous foreground microphone listeners on backgrounding
        stopClapMonitorInternal();
        mainHandler.post(this::destroyRecognizerOnMainThread);
    }

    @Override
    protected void handleOnDestroy() {
        stopClapMonitorInternal();
        mainHandler.post(() -> {
            destroyRecognizerOnMainThread();
            if (textToSpeech != null) {
                try {
                    textToSpeech.stop();
                    textToSpeech.shutdown();
                } catch (Exception ignored) {}
                textToSpeech = null;
            }
        });
        super.handleOnDestroy();
    }
}
