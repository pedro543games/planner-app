import { CabecalhoAba } from "@/components/common/CabecalhoAba";
import { ScrollView, View } from "react-native";

import { PerfilCard } from "@/components/PerfilComp/PerfilCard";
import { Preferencias } from "@/components/PerfilComp/Preferencias";
import { Aparencia } from "@/components/PerfilComp/Aparencia";
import { BackupDados } from "@/components/PerfilComp/BackupDados";
import { SuporteInformacoes } from "@/components/PerfilComp/SuporteInformacoes";
import { FerramentasDev } from "@/components/PerfilComp/FerramentasDev";

export function Perfil() {

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      <View className="flex-col gap-4">
        {/* HEADER */}
        <CabecalhoAba
          titulo="Perfil"
          subtitulo="Gerencie suas informações e preferências."
        />

        <PerfilCard />
        {/* Grupos com título pequeno fora do card (SecaoPerfil). */}
        <Aparencia />
        <Preferencias />
        <BackupDados />
        <SuporteInformacoes />
        {/* Só em desenvolvimento: massa de dados para medir performance. */}
        {__DEV__ && <FerramentasDev />}
      </View>
    </ScrollView>
  );
}
