/** Wat Shopify bij een mutatie teruggeeft als ze de invoer weigert: HTTP 200, dus admin() gooit dan niet. */
export type UserErrors = { userErrors: { message: string }[] };

/** Gooit als Shopify de mutatie weigerde. Zonder deze controle lijkt een geweigerde bewerking gelukt. */
export function eisGelukt(antwoord: UserErrors | null | undefined, wat: string): void {
  if (!antwoord) throw new Error(`${wat}: geen antwoord van Shopify.`);
  if (antwoord.userErrors?.length) throw new Error(`${wat}: ${antwoord.userErrors[0].message}`);
}
