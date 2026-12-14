import "server-only";
import { getCitiesOfState, getCountries, getStatesOfCountry } from "@countrystatecity/countries";
import { type CityOption, type CountryOption, type StateOption } from "../types/shippingPayment.types";

let cachedCountries: CountryOption[] | null = null;

/**
 * Lấy danh sách quốc gia trên thế giới từ `@countrystatecity/countries` (Việt Nam luôn đứng đầu).
 * Dùng cho mô hình lai: VN dùng API 34 tỉnh/xã Việt Nam, các quốc gia khác dùng Country → State → City.
 */
export async function fetchWorldCountries(): Promise<CountryOption[]> {
  if (cachedCountries) return cachedCountries;

  const raw = await getCountries();
  const list: CountryOption[] = raw
    .filter((item) => typeof item.iso2 === "string" && item.iso2.length === 2 && Boolean(item.name))
    .map((item) => ({
      iso2: item.iso2.toUpperCase(),
      name: item.iso2.toUpperCase() === "VN" ? "Việt Nam (Vietnam)" : item.name,
      region: item.region || "Other",
    }))
    .sort((a, b) => {
      if (a.iso2 === "VN") return -1;
      if (b.iso2 === "VN") return 1;
      return a.name.localeCompare(b.name, "en");
    });

  cachedCountries = list;
  return list;
}

/** Lấy danh sách Bang / Tỉnh của một quốc gia theo mã ISO-2 (VD: US, AU, JP) */
export async function fetchCountryStates(countryCode: string): Promise<StateOption[]> {
  const iso2 = countryCode.trim().toUpperCase();
  const raw = await getStatesOfCountry(iso2);
  return raw
    .filter((item) => Boolean(item.iso2) && Boolean(item.name))
    .map((item) => ({ iso2: item.iso2, name: item.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** Lấy danh sách Thành phố theo Quốc gia + Bang/Tỉnh */
export async function fetchStateCities(countryCode: string, stateCode: string): Promise<CityOption[]> {
  const raw = await getCitiesOfState(countryCode.trim().toUpperCase(), stateCode.trim());
  return raw
    .filter((item) => Boolean(item.name))
    .map((item) => ({ name: item.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}
