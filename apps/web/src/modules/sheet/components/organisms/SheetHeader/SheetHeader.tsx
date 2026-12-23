"use client";

import { ALIGNMENTS, CLASSES } from "@magista/shared";

import { toMediaUrl } from "@/core/services/http";
import { FeatureBadges } from "@/modules/features/components";
import {
  LEVEL_UP_LOCKED_TEXT,
  SHEET_ART_BUTTON_TEXT,
  SHEET_FACT_CLASSES,
  SHEET_HEADER_CLASSES,
} from "@/modules/sheet/sheet.constants";
import { CharacterImagesDialog } from "@/modules/library/components";
import { IdentityForm } from "@/modules/sheet/components/molecules";
import { portraitOf } from "@/modules/sheet/sheet.utils";
import { Avatar, Button, Icon, Text } from "@/shared/components/atoms";
import { ActionMenu, EditorModal, Panel } from "@/shared/components/molecules";

import { IDENTITY_FORM_ID } from "./SheetHeader.constants";
import { useSheetHeader } from "./SheetHeader.hook";
import type { SheetHeaderProps } from "./SheetHeader.types";
import { ArtDialog, SHEET_EFFECTS_TEXTS, SheetEffectsDialog } from "./subcomponents";

export function SheetHeader(props: SheetHeaderProps) {
  const { character, isGm, onLevelUp, headingAs = "h1" } = props;
  const { identity } = character.sheet;
  const {
    draft,
    open,
    close,
    change,
    save,
    effectsOpen,
    openEffects,
    closeEffects,
    saveEffects,
    imagesOpen,
    openImages,
    closeImages,
    artRef,
    openArt,
    menuItems,
  } = useSheetHeader(props);
  const facts = [
    { label: "Classe", value: CLASSES[identity.class].name },
    { label: "Nível", value: String(identity.level) },
    {
      label: "Alinhamento",
      value: identity.alignment ? ALIGNMENTS[identity.alignment].name : "Sem alinhamento",
    },
    { label: "Variação", value: identity.alignmentNote || "-" },
  ];
  return (
    <Panel variant="primary" className={SHEET_HEADER_CLASSES}>
      <div className="flex shrink-0 flex-col items-center gap-2 @min-[45rem]:self-center">
        <Avatar
          src={toMediaUrl(portraitOf(character))}
          name={character.name}
          size="hero"
          decorative
        />
        {character.artUrl && (
          <div className="hidden @min-[45rem]:block">
            <Button
              variant="ghost"
              size="sm"
              onClick={openArt}
              icon={<Icon name="image" size={14} />}
            >
              {SHEET_ART_BUTTON_TEXT}
            </Button>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 @min-[45rem]:gap-4">
        <div className="flex items-start justify-between gap-3 @min-[45rem]:flex-wrap">
          <div className="min-w-0">
            {character.features.length > 0 && (
              <div className="mb-2 flex min-h-6 flex-wrap items-center gap-x-4 gap-y-2">
                <FeatureBadges features={character.features} />
              </div>
            )}
            <Text variant="h2" as={headingAs} className="truncate @min-[45rem]:text-5xl">
              {character.name}
            </Text>
          </div>
          <ActionMenu
            label={`Ações de ${character.name}`}
            items={menuItems}
            className="shrink-0 @min-[45rem]:hidden"
          />
          <div className="hidden basis-full flex-wrap gap-2 @min-[45rem]:flex @min-[77rem]:basis-auto">
            <Button
              variant="secondary"
              size="sm"
              onClick={open}
              icon={<Icon name="pen-line" size={14} />}
            >
              Editar identidade
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={openEffects}
              icon={<Icon name="wand-sparkles" size={14} />}
            >
              {SHEET_EFFECTS_TEXTS.button}
            </Button>
            {isGm && (
              <Button
                variant="secondary"
                size="sm"
                onClick={openImages}
                icon={<Icon name="image" size={14} />}
              >
                Imagens
              </Button>
            )}
            {isGm ? (
              <Button
                variant="mystic"
                size="sm"
                onClick={onLevelUp}
                icon={<Icon name="chevrons-up" size={14} />}
              >
                Subir de nível
              </Button>
            ) : (
              <p className="flex min-h-8 items-center gap-2 font-sans text-sm text-muted-strong">
                <Icon name="lock" size={14} aria-hidden="true" />
                {LEVEL_UP_LOCKED_TEXT}
              </p>
            )}
          </div>
        </div>
        <dl className={SHEET_FACT_CLASSES.list}>
          {facts.map((fact) => (
            <div key={fact.label} className={SHEET_FACT_CLASSES.item}>
              <dt className={SHEET_FACT_CLASSES.label}>{fact.label}</dt>
              <dd className={SHEET_FACT_CLASSES.value}>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {character.artUrl && (
        <ArtDialog
          dialogRef={artRef}
          src={toMediaUrl(character.artUrl) ?? ""}
          name={character.name}
        />
      )}
      <EditorModal
        open={draft !== null}
        mode="edit"
        entityLabel="identidade"
        formId={IDENTITY_FORM_ID}
        onClose={close}
      >
        {draft && (
          <IdentityForm
            formId={IDENTITY_FORM_ID}
            value={draft}
            gmFieldsLocked={!isGm}
            onChange={change}
            onSubmit={save}
          />
        )}
      </EditorModal>
      {effectsOpen && (
        <SheetEffectsDialog
          characterName={character.name}
          effects={character.sheet.effects}
          onSave={saveEffects}
          onClose={closeEffects}
        />
      )}
      {imagesOpen && (
        <CharacterImagesDialog
          characterId={character.id}
          characterName={character.name}
          avatarUrl={character.avatarUrl}
          artUrl={character.artUrl}
          figureUrl={character.figureUrl}
          tokenStyle={character.tokenStyle}
          showTokenName={character.showTokenName}
          onClose={closeImages}
        />
      )}
    </Panel>
  );
}
