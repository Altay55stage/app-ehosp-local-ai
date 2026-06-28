import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import XAIExplanation from './XAIExplanation';
import { MedicalAttachmentService } from '../../services/MedicalAttachmentService';

// Composant de texte qui s'écrit lettre par lettre
function StreamingText({ text, isStreaming }: { text: string; isStreaming?: boolean }) {
  const [displayed, setDisplayed] = useState(isStreaming ? '' : text);
  const cursorOpacity = useRef(new Animated.Value(1)).current;
  const indexRef = useRef(0);

  useEffect(() => {
    if (!isStreaming) {
      setDisplayed(text);
      return;
    }
    // Réinitialise si le texte change complètement (nouveau message)
    setDisplayed('');
    indexRef.current = 0;

    const interval = setInterval(() => {
      indexRef.current += 3; // 3 caractères par tick pour vitesse naturelle
      if (indexRef.current >= text.length) {
        setDisplayed(text);
        clearInterval(interval);
      } else {
        setDisplayed(text.slice(0, indexRef.current));
      }
    }, 20);

    return () => clearInterval(interval);
  }, [text]);

  useEffect(() => {
    if (!isStreaming) return;
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(cursorOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    );
    blink.start();
    return () => blink.stop();
  }, [isStreaming]);

  return (
    <Text className={`${isStreaming ? 'text-white' : 'text-white'} text-base leading-6`}>
      {displayed}
      {isStreaming && displayed.length < text.length && (
        <Animated.Text style={{ opacity: cursorOpacity, color: '#FFFFFF' }}>▊</Animated.Text>
      )}
    </Text>
  );
}

export default function MessageBubble({ message }: { message: any }) {
  const isUser = message.isUser;
  const attachments = message.attachments || [];
  
  return (
    <View className={`w-full flex-row my-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <View className={`${isUser ? 'max-w-[82%] bg-white rounded-[24px]' : 'w-full bg-transparent'} p-4`}>
        {!isUser && message.agent && (
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-full bg-white items-center justify-center mr-2">
              <Text className="text-slate-950 text-xs font-black">IA</Text>
            </View>
            <View>
              <Text className="text-white text-sm font-black">{message.agent || 'Dr. IA'}</Text>
              <Text className="text-slate-500 text-[10px]">Équipe eHosp</Text>
            </View>
          </View>
        )}
        
        {attachments.length > 0 && (
          <View className="mb-3">
            <Text className={`${isUser ? 'text-slate-500' : 'text-slate-500'} text-[10px] font-black uppercase mb-2`}>
              {attachments.length} pièce(s) jointe(s)
            </Text>
            <View className="flex-row flex-wrap">
              {attachments.slice(0, 6).map((item: any) => (
                <View
                  key={item.id}
                  className={`${isUser ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10'} border rounded-2xl p-2 mr-2 mb-2`}
                  style={{ width: attachments.length === 1 ? 210 : 118 }}
                >
                  {item.kind === 'image' && (item.base64 || item.uri) ? (
                    <Image
                      source={{ uri: item.base64 ? `data:image/jpeg;base64,${item.base64}` : item.uri }}
                      style={{ width: '100%', height: attachments.length === 1 ? 138 : 74, borderRadius: 14, marginBottom: 8 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View className={`${isUser ? 'bg-white' : 'bg-white/10'} h-[74px] rounded-2xl items-center justify-center mb-2`}>
                      <Ionicons
                        name={item.kind === 'pdf' ? 'document-text' : item.kind === 'audio' ? 'mic' : 'attach'}
                        size={24}
                        color={isUser ? '#020617' : '#FFFFFF'}
                      />
                    </View>
                  )}
                  <Text className={`${isUser ? 'text-slate-950' : 'text-white'} text-[11px] font-black`} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text className={`${isUser ? 'text-slate-500' : 'text-slate-500'} text-[10px] mt-1`} numberOfLines={1}>
                    {item.status === 'ready' ? 'Prêt IA' : item.status === 'metadata_only' ? 'Métadonnées' : item.status === 'password_required' ? 'Mot de passe' : 'Non supporté'} · {MedicalAttachmentService.formatSize(item.size)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {!attachments.length && message.imageBase64 && (
          <Image 
            source={{ uri: `data:image/jpeg;base64,${message.imageBase64}` }} 
            style={{ width: 200, height: 200, borderRadius: 8, marginBottom: 8 }} 
            resizeMode="cover"
          />
        )}
        {!attachments.length && message.imageUrl && !message.imageBase64 && (
          <Image 
            source={{ uri: message.imageUrl }} 
            style={{ width: 200, height: 200, borderRadius: 8, marginBottom: 8 }} 
            resizeMode="cover"
          />
        )}

        {message.text ? (
          isUser ? (
            <Text className="text-slate-950 text-base leading-6">{message.text}</Text>
          ) : (
            <StreamingText text={message.text} isStreaming={!isUser && message.isStreaming} />
          )
        ) : null}
        
        {!isUser && message.xaiExplanation && (
          <XAIExplanation explanation={message.xaiExplanation} sources={message.sources} />
        )}
      </View>
    </View>
  );
}
