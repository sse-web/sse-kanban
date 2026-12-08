import { useState } from "react";

interface SubTask {
  id: number;
  label: string;
  completed: boolean;
}

export default function Subtasks() {
  const [subTasks, setSubTasks] = useState<SubTask[]>([
    { id: 1, label: "Complete project proposal", completed: false },
    { id: 2, label: "Conduct market research", completed: false },
    { id: 3, label: "Design user interface mockups", completed: false },
    { id: 4, label: "Develop backend api", completed: false },
    { id: 5, label: "Implement authentication system", completed: false },
  ]);

  const totalTasks = subTasks.length;
  const completedTasks = subTasks.filter((t) => t.completed).length;
  const progressPercentage =
    totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const handleToggle = (id: number) => {
    const updatedTasks = subTasks.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    );
    setSubTasks(updatedTasks);
  };

  const addSubTask = () => {
    const newTitle = prompt("Enter subtask name:");
    if (newTitle) {
      setSubTasks([
        ...subTasks,
        { id: Date.now(), label: newTitle, completed: false },
      ]);
    }
  };

  return (
    <div className="MuiBox-root css-twecvs">
      <div>
        <p className="MuiTypography-root MuiTypography-body2 css-12otq59">
          {completedTasks} of {totalTasks}
        </p>
        <span
          className="MuiLinearProgress-root MuiLinearProgress-colorInherit MuiLinearProgress-determinate css-r1tftk"
          role="progressbar"
        >
          <span
            className="MuiLinearProgress-bar MuiLinearProgress-bar1 MuiLinearProgress-barColorInherit MuiLinearProgress-bar1Determinate css-3zs2hl"
            // style="transform: translateX(0%)"
            style={{ transform: `translateX(-${100 - progressPercentage}%)` }}
            // style={{ transform: `translateX(-20%)` }}
          ></span>
        </span>
      </div>
      <div className="MuiFormGroup-root css-1ytbthu">
        {subTasks.map((task) => (
          <label
            key={task.id}
            className="MuiFormControlLabel-root MuiFormControlLabel-labelPlacementEnd css-1xns2wo"
          >
            <span
              className={`MuiButtonBase-root MuiCheckbox-root MuiCheckbox-colorPrimary MuiCheckbox-sizeSmall PrivateSwitchBase-root MuiCheckbox-root MuiCheckbox-colorPrimary MuiCheckbox-sizeSmall ${
                task.completed ? "Mui-checked" : ""
              } MuiCheckbox-root MuiCheckbox-colorPrimary MuiCheckbox-sizeSmall css-6ov7ep`}
            >
              <input
                className="PrivateSwitchBase-input css-j8yymo"
                type="checkbox"
                checked={task.completed}
                onChange={() => handleToggle(task.id)}
                name={task.label}
              />
              {task.completed ? (
                <svg
                  className="MuiSvgIcon-root MuiSvgIcon-fontSizeSmall css-qgieeu"
                  focusable="false"
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                >
                  <path d="M17 2a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm-1.625 7.255-4.13 4.13-1.75-1.75a.881.881 0 0 0-1.24 0c-.34.34-.34.89 0 1.24l2.38 2.37c.17.17.39.25.61.25.23 0 .45-.08.62-.25l4.75-4.75c.34-.34.34-.89 0-1.24a.881.881 0 0 0-1.24 0Z"></path>
                </svg>
              ) : (
                <svg
                  className="MuiSvgIcon-root MuiSvgIcon-fontSizeSmall css-qgieeu"
                  focusable="false"
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                >
                  <path d="M17.9 2.318A5 5 0 0 1 22.895 7.1l.005.217v10a5 5 0 0 1-4.783 4.995l-.217.005h-10a5 5 0 0 1-4.995-4.783l-.005-.217v-10a5 5 0 0 1 4.783-4.996l.217-.004h10Zm-.5 1.5h-9a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-9a4 4 0 0 0-4-4Z"></path>
                </svg>
              )}
            </span>
            <span className="MuiTypography-root MuiTypography-body1 MuiFormControlLabel-label css-1o5e1s4">
              {task.label}
            </span>
          </label>
        ))}
      </div>

      <button
        className="MuiButtonBase-root MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-outlined MuiButton-outlinedInherit MuiButton-sizeMedium MuiButton-outlinedSizeMedium MuiButton-colorInherit MuiButton-disableElevation css-g4mmzg"
        tabIndex={0}
        type="button"
        onClick={addSubTask}
      >
        <span className="MuiButton-icon MuiButton-startIcon MuiButton-iconSizeMedium css-cveorv">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            xmlnsXlink="http://www.w3.org/1999/xlink"
            aria-hidden="true"
            role="img"
            className="iconify iconify--mingcute minimal__iconify__root css-eadae1"
            id="_r_4h_"
            width="1em"
            height="1em"
            viewBox="0 0 24 24"
          >
            <g fill="none">
              <path d="m12.593 23.258l-.011.002l-.071.035l-.02.004l-.014-.004l-.071-.035q-.016-.005-.024.005l-.004.01l-.017.428l.005.02l.01.013l.104.074l.015.004l.012-.004l.104-.074l.012-.016l.004-.017l-.017-.427q-.004-.016-.017-.018m.265-.113l-.013.002l-.185.093l-.01.01l-.003.011l.018.43l.005.012l.008.007l.201.093q.019.005.029-.008l.004-.014l-.034-.614q-.005-.018-.02-.022m-.715.002a.02.02 0 0 0-.027.006l-.006.014l-.034.614q.001.018.017.024l.015-.002l.201-.093l.01-.008l.004-.011l.017-.43l-.003-.012l-.01-.01z"></path>
              <path
                fill="currentColor"
                d="M11 20a1 1 0 1 0 2 0v-7h7a1 1 0 1 0 0-2h-7V4a1 1 0 1 0-2 0v7H4a1 1 0 1 0 0 2h7z"
              ></path>
            </g>
          </svg>
        </span>
        Add subtask
      </button>
    </div>
  );
}
