/** An access rule that refuses everybody. The Local API's `overrideAccess` still passes it. */
export const nobody = (): false => false;
