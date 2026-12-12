import Input, { type InputProps } from '../../form/Input';
import RollGroupIcon from '../../icons/RollGroupIcon';
import RollEachIcon from '../../icons/RollEachIcon';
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
    <Rollable
      Component={Input}
      value={initiative}
      customClasses="create-creature-form--item__number"
      error={error}
      ariaLabel="create creature form. Initiative (optional)"
      label="Initiative (optional)"
      name="initiative"
      handleChange={handleChange}
      submitHandler={toggleRollEachInitiative}
      rightControls={{
        rightTitle: rollEachInitiative
          ? 'Roll initiative as group'
          : 'Roll initiative per creature',
        RightSubmitIcon: rollEachInitiative ? <RollEachIcon /> : <RollGroupIcon />,
      }}
      inputId="create-creature-form-initiative"
      ref={inputRef}
    />
  );
}
