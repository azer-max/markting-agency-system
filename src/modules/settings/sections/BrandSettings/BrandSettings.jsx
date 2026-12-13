import { BRAND } from "@/config/brand";
import { colorVarName } from "@/lib/theme";
import { BrandMark } from "@/components/brand/BrandMark/BrandMark";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import "./BrandSettings.css";

export function BrandSettings() {
  return (
    <div className="layout-grid">
      <Panel className="span-5" title="Identity">
        <div className="brand-settings__mark">
          <BrandMark size={40} />
        </div>
        <DefinitionList
          columns={1}
          items={[
            { label: "Name", value: BRAND.name },
            { label: "Short name", value: BRAND.shortName },
            { label: "Tagline", value: BRAND.tagline },
            { label: "Typography", value: `${BRAND.typography.fontFamily} / ${BRAND.typography.monoFontFamily}` },
            { label: "Radius", value: <span className="mono">{BRAND.ui.radius}</span> },
          ]}
        />
      </Panel>
      <Panel className="span-7" title="Color tokens" subtitle="Exposed as CSS custom properties — components never hard-code colors">
        <ul className="brand-settings__swatches">
          {Object.entries(BRAND.colors).map(([key, value]) => (
            <li key={key}>
              <span className="brand-settings__swatch" style={{ background: `var(${colorVarName(key)})` }} aria-hidden />
              <span>
                <span className="mono">{colorVarName(key)}</span>
                <span className="subtle mono">{value}</span>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
