export async function fetchKanban(kanbanId: string) {
  try {
    const response = await fetch(`/api/kanban/${kanbanId}`, {
      method: "GET",
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || "Failed to fetch Kanban");
    }

    const kanbanData = await response.json();
    console.log("Fetched Kanban:", kanbanData);
    return kanbanData; // Return the fetched Kanban data
  } catch (error) {
    console.error("Error fetching Kanban:", error);
  }
}
