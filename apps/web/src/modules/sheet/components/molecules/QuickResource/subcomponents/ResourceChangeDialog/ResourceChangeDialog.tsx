"use client";

import { ARENA_CHANGE_AMOUNT_MAX } from "@magista/shared";

import { Button, Icon, Text } from "@/shared/components/atoms";
import { Modal, NumberField, Stepper } from "@/shared/components/molecules";

import {
  RESOURCE_CHANGE_QUICK_AMOUNTS,
  RESOURCE_CHANGE_TEXTS,
} from "../../QuickResource.constants";
import { resourceText } from "../../QuickResource.utils";
import { useResourceChangeDialog } from "./ResourceChangeDialog.hook";
import type { ResourceChangeDialogProps } from "./ResourceChangeDialog.types";

/**
 * "Tomei 17": type (or tap) an amount and choose damage or healing; the exact current value is also there.
 */
export function ResourceChangeDialog(props: ResourceChangeDialogProps) {
  const { label, tone, resource, onCurrentChange, onClose } = props;
  const { formId, amountId, amount, setAmount, afterDamage, afterHeal, onSubmit, onHeal } =
    useResourceChangeDialog(props);
  return (
    <Modal
      open
      size="sm"
      title={RESOURCE_CHANGE_TEXTS.title(label)}
      description={`${label} ${resourceText(resource)}`}
      onClose={onClose}
      footer={
        <div className="grid w-full grid-cols-2 gap-3">
          <Button
            type="submit"
            form={formId}
            disabled={afterDamage === null}
            icon={<Icon name="swords" size={16} />}
            className="px-2"
          >
            {RESOURCE_CHANGE_TEXTS.damage}
          </Button>
          <Button
            variant="mystic"
            onClick={onHeal}
            disabled={afterHeal === null}
            icon={<Icon name="heart" size={16} />}
            className="px-2"
          >
            {RESOURCE_CHANGE_TEXTS.heal}
          </Button>
          <span aria-live="polite" className="contents font-sans text-sm text-muted-strong">
            <span className="text-center">
              {afterDamage !== null && RESOURCE_CHANGE_TEXTS.leaves(afterDamage)}&nbsp;
            </span>
            <span className="text-center">
              {afterHeal !== null && RESOURCE_CHANGE_TEXTS.leaves(afterHeal)}&nbsp;
            </span>
          </span>
        </div>
      }
    >
      <form id={formId} onSubmit={onSubmit} className="grid gap-2">
        <Text variant="fieldLabel" htmlFor={amountId}>
          {RESOURCE_CHANGE_TEXTS.amount}
        </Text>
        <div className="flex items-center gap-2">
          <NumberField
            id={amountId}
            data-autofocus
            autoComplete="off"
            min={1}
            max={ARENA_CHANGE_AMOUNT_MAX}
            value={amount}
            onValueChange={setAmount}
            className="min-w-0 flex-1 text-xl"
          />
          {RESOURCE_CHANGE_QUICK_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={RESOURCE_CHANGE_TEXTS.quick(value)}
              aria-pressed={amount === value}
              onClick={() => setAmount(value)}
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center border border-white/10 bg-black/40 font-serif text-base text-muted-strong transition-colors hover:border-gold-400/60 hover:text-label aria-pressed:border-gold-400 aria-pressed:bg-gold-400/10 aria-pressed:text-gold-300"
            >
              {value}
            </button>
          ))}
        </div>
      </form>
      <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
        <div>
          <Text variant="fieldLabel" as="p">
            {RESOURCE_CHANGE_TEXTS.exact}
          </Text>
          <p className="mt-1 font-sans text-[13px] text-muted-strong">
            {RESOURCE_CHANGE_TEXTS.exactHint}
          </p>
        </div>
        <Stepper
          value={resource.current}
          min={0}
          max={resource.max ?? undefined}
          onValueChange={onCurrentChange}
          tone={tone === "health" ? "ruby" : "teal"}
          label={`${label}, valor atual`}
        />
      </div>
    </Modal>
  );
}
