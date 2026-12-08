import { Draggable } from "@hello-pangea/dnd";
import type { IKanbanTask } from "@/types";
import { useDispatch, useSelector } from "@/store";
import { setCurrentTask } from "@/store/slice/kanban";
import { TaskAssignees, TaskPriority, TaskStats } from "./components";

interface TaskProps {
  task: IKanbanTask;
  index: number;
  canEdit?: boolean;
}

export default function Task(props: TaskProps) {
  const dispatch = useDispatch();
  const { currentTask } = useSelector((state) => state.kanban);
  const isDetailOpen = currentTask && currentTask.id === props.task.id;

  const hasFooterContent =
    (props.task.comments?.length || 0) > 0 ||
    (props.task.attachments?.length || 0) > 0 ||
    (props.task.assignee?.length || 0) > 0 ||
    (props.task._count?.taskLikes || 0) > 0;

  const handleTaskClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    dispatch(setCurrentTask(props.task.id));
  };

  return (
    <Draggable draggableId={props.task.id} index={props.index} isDragDisabled={props.canEdit === false}>
      {(provided) => (
        <li
          data-task-id={props.task.id}
          className={`minimal__kanban__item__root ${
            isDetailOpen ? "--open-details" : ""
          } css-1wrbrwa`}
          ref={provided.innerRef}
          onClick={handleTaskClick}
          {...provided.dragHandleProps}
          {...provided.draggableProps}
        >
          {props.task.attachments && props.task.attachments.length > 0 && (
            <div className="MuiBox-root css-1fpbn3p">
              <img
                className="minimal__image__root MuiBox-root css-1sv1pbo"
                alt={props.task.attachments[0]}
                src={props.task.attachments[0]}
              />
            </div>
          )}
          <div className="css-m1s1we">
            <TaskPriority priority={props.task.priority} />

            <span className="MuiTypography-root MuiTypography-subtitle2 MuiTypography-noWrap css-r9of5j">
              {props.task.name}
            </span>

            {hasFooterContent && (
              <div className="MuiBox-root css-1513z0b">
                <TaskStats task={props.task} />
                <span className="MuiBox-root css-i9gxme"></span>
                <TaskAssignees assignees={props.task.assignee} />
              </div>
            )}
          </div>
        </li>
      )}
    </Draggable>
  );
}
