const DescriptionSection = ({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string) => void;
}) => (
  <div className="MuiBox-root css-k008qs">
    <span className="css-7wf9v8"> Description </span>
    <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root css-1vbfw84">
      <div className="MuiInputBase-root MuiOutlinedInput-root MuiInputBase-sizeSmall MuiInputBase-multiline css-temrtt">
        <textarea
          className="MuiInputBase-input MuiOutlinedInput-input MuiInputBase-inputMultiline MuiInputBase-inputSizeSmall css-1fbc2wq"
          style={{ height: "144px", overflow: "hidden" }}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
        <fieldset
          aria-hidden="true"
          className="MuiOutlinedInput-notchedOutline css-19r99l9"
        >
          <legend className="css-w4cd9x">
            <span className="notranslate" aria-hidden="true">
              &#8203;
            </span>
          </legend>
        </fieldset>
      </div>
    </div>
  </div>
);

export default DescriptionSection;
