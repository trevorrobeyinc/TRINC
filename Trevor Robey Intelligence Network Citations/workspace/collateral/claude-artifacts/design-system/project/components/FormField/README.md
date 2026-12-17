A form field asks for one thing, names it with a visible label, and says under it how the answer is used. Hand-written from `workspace/collateral/landing-page/intake.html` (`.field-label`, `input`, `.field-note`, `.field-error`, `.radio-card`).

- **Label**: a real `<label for>` in `field-label`, Plex Mono capitals in `color-text-muted`, `space-6` above the input and 18px below the field before it.
- **Input**: a `color-bg-base` fill, a `border-hairline` of `color-border-subtle`, 14px Plex Sans in `color-text-primary`, padded 10px by `space-12`, full width, square. The border is decoration at 1.2:1; the label is what names the field.
- **Focus**: the border and a 1px outline turn `color-accent-primary`, so focus stays visible even on a field in error.
- **Note**: `field-note` in `color-text-muted`, `space-4` under the input, saying plainly what the answer scopes.
- **Error**: the border turns `color-error`, and a `field-error` message under it says what to fix (*Enter a valid email address*). Set `aria-invalid="true"` and tie the message to the input with `aria-describedby`.
- **Radio card**: the whole card is the choice. The radio is visually hidden, so keyboard focus is drawn on the card, a `focus-ring` in `color-accent-primary` at 2px offset. Selected, the card takes a `color-accent-primary` border on `color-surface-selected`. Inside: the question in 15px semibold; the offer and its price in 12px Plex Mono `color-accent-primary`, word for word from `OFFERINGS.md`; then a 12px description in `color-text-muted`.
- The intake form drafts an email for the buyer to send. Never ask for a password, payment details or patient data in a form.
- The consumer supplies the label, the note, the error message, and for a radio card its question, offer, price and description.
