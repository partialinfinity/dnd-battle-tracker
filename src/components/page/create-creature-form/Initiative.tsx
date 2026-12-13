import Input, { type InputProps } from '../../form/Input';
import Switch from '../../form/Switch';
import Rollable, { type RollableHandle } from '../../form/Rollable';

export default function Initiative({
  initiative,
  error,
  handleChange,
  rollEachInitiative,
  toggleRollEachInitiative,
  inputRef,
}: {
  initiative: string | number;
  error: string;
  handleChange: InputProps['handleChange'];
  rollEachInitiative: boolean;
  toggleRollEachInitiative: () => void;
  inputRef: React.Ref<RollableHandle>;
}) {
  return (
    <div className="create-creature-form--item__number create-creature-form--rollable">
      <Rollable
        Component={Input}
        value={initiative}
        error={error}
        ariaLabel="create creature form. Initiative (optional)"
        label="Initiative (optional)"
        name="initiative"
        handleChange={handleChange}
        inputId="create-creature-form-initiative"
        ref={inputRef}
      />
      <Switch
        label="Roll initiative for each"
        checked={rollEachInitiative}
        onChange={toggleRollEachInitiative}
      />
    </div>
  );
}
