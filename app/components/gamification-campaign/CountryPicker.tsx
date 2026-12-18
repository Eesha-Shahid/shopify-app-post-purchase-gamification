import { useEffect, useMemo, useState } from "react";
import { ReactCountryFlag } from "react-country-flag";
import { CustomTextfield } from "app/components";
import { ICountry } from "app/definitions/types";
import { useShopCountries } from "app/hooks/useShopCountries";

interface ModalElement extends HTMLElement {
  showOverlay?: () => void;
  hideOverlay?: () => void;
}

const MODAL_ID = "country-picker-modal";
const getModal = () =>
  document.getElementById(MODAL_ID) as ModalElement | null;

interface CountryPickerProps {
  countries: ICountry[];
  onChange: (countries: ICountry[]) => void;
}

const CountryFlag = ({ code, name }: ICountry) => (
  <ReactCountryFlag
    svg
    countryCode={code}
    aria-label={name}
    style={{ width: "1.5rem", height: "1.125rem", objectFit: "cover", borderRadius: "2px" }}
  />
);

const CountryPicker = ({ countries, onChange }: CountryPickerProps) => {
  const allCountries = useShopCountries();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ICountry[]>([]);

  // "hide" fires however the modal closes: X, backdrop click, Escape.
  useEffect(() => {
    const el = getModal();
    if (!el) return;
    const onHide = () => setIsOpen(false);
    el.addEventListener("hide", onHide);
    return () => el.removeEventListener("hide", onHide);
  }, []);

  const openModal = () => {
    setSelected(countries);
    setQuery("");
    setIsOpen(true);
    getModal()?.showOverlay?.();
  };
  const closeModal = () => getModal()?.hideOverlay?.();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? allCountries.filter((c) => c.name.toLowerCase().includes(q))
      : allCountries;
  }, [allCountries, query]);

  const toggle = (country: ICountry) =>
    setSelected((prev) =>
      prev.some((c) => c.code === country.code)
        ? prev.filter((c) => c.code !== country.code)
        : [...prev, country],
    );

  const remove = (code: string) =>
    onChange(countries.filter((c) => c.code !== code));

  return (
    <s-stack rowGap="small-200">
      <s-grid gridTemplateColumns="1fr auto" gap="small-200" alignItems="center">
        {/* Click/tap opens the modal without focusing the input */}
        <div
          role="presentation"
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            openModal();
          }}
        >
          <CustomTextfield
            icon="search"
            placeholder="Search countries"
            currentValue=""
            // onFocus={openModal}
          />
        </div>
        <s-button variant="secondary" onClick={openModal}>
          Browse
        </s-button>
      </s-grid>

      {countries.length > 0 && (
        <s-stack>
          {countries.map((country) => (
            <s-box
              key={country.code}
              borderStyle="solid none none none"
              border="base"
              paddingInline="base"
              paddingBlock="small"
            >
              <s-grid gridTemplateColumns="1fr auto" gap="base" alignItems="center">
                <s-stack direction="inline" gap="small" alignItems="center">
                  <CountryFlag {...country} />
                  <s-text>{country.name}</s-text>
                </s-stack>
                <s-button
                  icon="x"
                  variant="tertiary"
                  accessibilityLabel={`Remove ${country.name}`}
                  onClick={() => remove(country.code)}
                />
              </s-grid>
            </s-box>
          ))}
        </s-stack>
      )}

      <s-modal id={MODAL_ID} heading="Add countries">
        <s-stack gap="small-200">
          <CustomTextfield
            icon="search"
            placeholder="Search countries"
            currentValue={query}
            onInput={setQuery}
          />
          {isOpen && (
            <s-stack>
              {filtered.map((country) => (
                <s-clickable
                  key={country.code}
                  borderStyle="solid none none none"
                  border="base"
                  paddingInline="base"
                  paddingBlock="small"
                  onClick={() => toggle(country)}
                >
                  <s-stack direction="inline" gap="small" alignItems="center">
                    <s-checkbox
                      checked={selected.some((c) => c.code === country.code)}
                      onInput={(e) => {
                        e.stopPropagation();
                        toggle(country);
                      }}
                    />
                    <CountryFlag {...country} />
                    <s-text>{country.name}</s-text>
                  </s-stack>
                </s-clickable>
              ))}
            </s-stack>
          )}
        </s-stack>

        <s-button slot="secondary-actions" onClick={closeModal}>
          Cancel
        </s-button>
        <s-button
          slot="primary-action"
          variant="primary"
          disabled={selected.length === 0}
          onClick={() => {
            onChange([...selected].sort((a, b) => a.name.localeCompare(b.name)));
            closeModal();
          }}
        >
          Add
        </s-button>
      </s-modal>
    </s-stack>
  );
};

export default CountryPicker;