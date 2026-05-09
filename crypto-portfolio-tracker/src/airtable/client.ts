import Airtable from "airtable";

let _base: ReturnType<Airtable["base"]> | null = null;

export function getBase(apiKey: string, baseId: string): ReturnType<Airtable["base"]> {
  if (!_base) {
    Airtable.configure({ apiKey });
    _base = Airtable.base(baseId);
  }
  return _base;
}
