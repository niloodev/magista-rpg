# Mapa Figma → código

Figma `Magista - Design System`, fileKey `dMwecciEK6QoiZN3KpssrT` (página 🧩 Componentes `29:2`, organizada nos níveis do Atomic Design).

- Button (Primary/Secondary/Mystic/Destructive/Ghost × SM/MD/LG) (`54:68`): `shared/components/atoms/Button`
- Input (Default/Password/Micro), Textarea (`55:73`, `30:13`): `atoms/Input`, `atoms/Textarea`, `molecules/PasswordField`, `molecules/NumberField`
- Select (`43:12`): `atoms/Select` (select nativo estilizado)
- Checkbox (`55:18`): `atoms/Checkbox` (tons ruby/teal)
- Typography (`39:16`): `atoms/Text`
- Ícones `icon/*` (lucide) (`53:*`): `atoms/Icon`
- Stepper / Stepper Button (`44:60`, `39:95`): `molecules/Stepper`
- Panel (`44:167`): `molecules/Panel` (glass/primary/inner; faltam interactive e empty) + `molecules/SectionHeader`
- Attribute Card (`30:106`): `modules/sheet/components/molecules/AttributeCard`
- Stat Circle (CA/BP) (`44:84`): `modules/sheet/.../StatCircle`
- Info Bar (`44:107`): `modules/sheet/.../RollBar`
- Resource Bar (Health/Sanity) (`44:140`): `modules/sheet/.../ResourceBar`
- Tactical Action (`44:180`): `modules/sheet/.../BlockCard` (bloqueios) e `OpeningAction` (gastos de Aberturas)
- Connection Counter (`44:71`): Contador de Aberturas em `CombatPanel`
- Inventory Item / List (`44:211`, `45:70`): `InventoryPanel` + `InventoryEntry`
- Chat Bubble (Roll) (`44:275`): `modules/table/components/organisms/RollFeed` (`RollCard`), versão inicial do feed
- Login 1920x1080 (`11:2`): `modules/auth`
- Dice Roll Popup (`45:28`): `modules/table/components/organisms/DiceRollOverlay` (com tema dourado de crítico)
- Record Form (`45:110`): `shared/components/molecules/EditorModal` + `modules/sheet/components/molecules/*Form`
- Pendentes: Badge `29:58`, Radio `55:41`, Switch `30:44`, Slider `30:48`, Icon Badge `43:54`, System Pill `43:57`, Chat Header `44:287`, Chat Input `44:299`, Dice Menu `44:314`, Chat Interface `45:227`
