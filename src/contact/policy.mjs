export const CONTACT_RECIPIENT = 'admin@kenshiwiki.com';
export const CONTACT_SENDER = 'forms@kenshiwiki.com';
export const CONTACT_ENDPOINT = '/api/contact';
/** Where a mod requester's confirm link leads (docs/mod-requests.md "Counting people"). */
export const CONFIRM_ENDPOINT = '/api/confirm';
export const MAX_BODY_BYTES = 64 * 1024;
export const fields = {name:100,email:254,affected:4000,message:10000,token:2048,website:200};
export const forms = {
  general: {action:'wiki_contact',topics:{question:'General question',correction:'Correction',contribution:'Proposed contribution'}},
  copyright: {action:'wiki_copyright',topics:{copyright:'Copyright concern',permission:'Permission information',removal:'Removal request'}},
  // A Steam Workshop mod to cover (docs/mod-requests.md). Its link is the affected field, and the reply address is optional.
  mod: {action:'wiki_mod_request',topics:{any:'Any of these',viewer:'Show its data in the data viewer',page:'Write a wiki page about it',port:'Request a Meitou port'}}
};
/** Kenshi's Steam app, which a requested Workshop item must belong to. */
export const KENSHI_APP = 233860;
/** The Workshop item id in a Steam Workshop link, or null. */
export function workshopId(link) {
  const url = URL.canParse(link) ? new URL(link) : null;
  if (!url || url.protocol !== 'https:' || url.hostname !== 'steamcommunity.com' || !/^\/(sharedfiles|workshop)\/filedetails\/?$/.test(url.pathname)) return null;
  const id = url.searchParams.get('id');
  return /^\d{4,12}$/.test(id ?? '') ? id : null;
}
