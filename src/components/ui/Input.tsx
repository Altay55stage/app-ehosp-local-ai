import React, { useState } from 'react';
import { TextInput, View, Text, TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
}

export default function Input({ label, error, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View className="mb-4">
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-slate-300 font-semibold">{label}</Text>
        {focused && <Text className="text-white/80 text-[10px] uppercase font-bold">actif</Text>}
      </View>
      <TextInput
        className={`bg-white/5 border rounded-2xl px-4 py-3.5 text-white ${focused ? 'border-white/40' : 'border-white/10'}`}
        placeholderTextColor="#64748B"
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          props.onBlur?.(event);
        }}
        {...props}
      />
      {error && <Text className="text-urgent mt-1 text-sm">{error}</Text>}
    </View>
  );
}
