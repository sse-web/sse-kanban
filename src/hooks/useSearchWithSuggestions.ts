import React, { useMemo, useState } from "react";

type BaseCommand = {
  trigger: string;
};

type ScopedCommand<T> = BaseCommand & {
  scope: keyof T;
  filter?: never;
};

type FilterCommand<T> = BaseCommand & {
  filter: (item: T) => boolean;
  scope?: never;
};

export type CommandConfig<T> = ScopedCommand<T> | FilterCommand<T>;

type BaseSearchConfig<T> = {
  commands?: CommandConfig<T>[];
};

export interface UseSearchSuggestionsResult<T> {
  query: string;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  filteredData: T[];
  ghostText: string;
  isSuggestionAvailable: boolean;
  inputProps: {
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  };
}

/**
 * A hook to handle search with "Ghost Text" autocomplete and command filtering.
 * * @param data - The array of data objects to search through.
 * @param searchKeys - An array of keys (e.g., ['name', 'email']) to search against.
 * @param config - Optional configuration for commands (e.g., :assigned).
 */
export function useSearchWithSuggestions<
  T extends Record<string, any>,
  K extends keyof T
>(
  data: T[],
  searchKeys: readonly K[],
  config?: BaseSearchConfig<T>
): UseSearchSuggestionsResult<T>;

export function useSearchWithSuggestions<
  T extends Record<string, any>,
  K extends keyof T
>(
  data: T[],
  searchKeys: readonly K[],
  config: BaseSearchConfig<T> = {}
): UseSearchSuggestionsResult<T> {
  const { commands = [] } = config;
  const [query, setQuery] = useState("");

  const normalizedCommands = useMemo(() => {
    return commands.map((cmd) => ({
      ...cmd,
      trigger: cmd.trigger.startsWith(":") ? cmd.trigger : `:${cmd.trigger}`,
    }));
  }, [commands]);

  const suggestionDetails = useMemo(() => {
    if (!query) return null;
    const lowerQuery = query.toLowerCase();

    const activeCommand = normalizedCommands.find(
      (cmd) =>
        lowerQuery.startsWith(cmd.trigger + " ") || lowerQuery === cmd.trigger
    );

    if (activeCommand) {
      // If typing arguments
      if (lowerQuery.length > activeCommand.trigger.length) {
        const searchPart = lowerQuery.replace(activeCommand.trigger, "").trim();
        const keysToSearch = activeCommand.scope
          ? [activeCommand.scope]
          : searchKeys;

        const match = data.find((item) => {
          return keysToSearch.some((key) => {
            const val = item[key];
            if (Array.isArray(val)) {
              return (val as string[]).some((v) =>
                v.toLowerCase().startsWith(searchPart)
              );
            }
            return String(val).toLowerCase().startsWith(searchPart);
          });
        });

        if (match) {
          let matchedText = "";
          keysToSearch.forEach((key) => {
            const val = match[key];
            if (Array.isArray(val)) {
              const subMatch = (val as string[]).find((v) =>
                v.toLowerCase().startsWith(searchPart)
              );
              if (subMatch) matchedText = subMatch;
            } else if (String(val).toLowerCase().startsWith(searchPart)) {
              matchedText = String(val);
            }
          });

          if (matchedText) {
            return { text: `${activeCommand.trigger} ${matchedText}` };
          }
        }
        return null;
      }
      return null;
    }

    if (lowerQuery.startsWith(":")) {
      const matchedCommand = normalizedCommands.find(
        (cmd) =>
          cmd.trigger.startsWith(lowerQuery) && lowerQuery !== cmd.trigger
      );
      if (matchedCommand) {
        return { text: matchedCommand.trigger };
      }
    }

    if (!lowerQuery.startsWith(":")) {
      const match = data.find((item) => {
        return searchKeys.some((key) => {
          const val = item[key];
          if (Array.isArray(val)) {
            return (val as string[]).some((v) =>
              v.toLowerCase().startsWith(lowerQuery)
            );
          }
          return String(val).toLowerCase().startsWith(lowerQuery);
        });
      });

      if (match) {
        let matchedText = "";
        searchKeys.forEach((key) => {
          const val = match[key];
          if (Array.isArray(val)) {
            const subMatch = (val as string[]).find((v) =>
              v.toLowerCase().startsWith(lowerQuery)
            );
            if (subMatch) matchedText = subMatch;
          } else if (String(val).toLowerCase().startsWith(lowerQuery)) {
            matchedText = String(val);
          }
        });
        if (matchedText) return { text: matchedText };
      }
    }

    return null;
  }, [query, data, searchKeys, normalizedCommands]);

  const ghostText = useMemo(() => {
    if (!suggestionDetails || !query) return "";
    const fullSuggestion = suggestionDetails.text;
    if (fullSuggestion.toLowerCase().startsWith(query.toLowerCase())) {
      return query + fullSuggestion.slice(query.length);
    }

    return "";
  }, [query, suggestionDetails]);

  const filteredData = useMemo(() => {
    const lowerQuery = query.toLowerCase();
    const activeCommand = normalizedCommands.find((cmd) =>
      lowerQuery.startsWith(cmd.trigger)
    );

    if (!activeCommand && lowerQuery.startsWith(":")) {
      return normalizedCommands.some((cmd) =>
        cmd.trigger.startsWith(lowerQuery)
      )
        ? data
        : [];
    }

    if (activeCommand) {
      let results = data;
      if (activeCommand.filter) {
        results = results.filter(activeCommand.filter);
      }

      const searchPart = lowerQuery.replace(activeCommand.trigger, "").trim();
      if (searchPart) {
        const keysToSearch = activeCommand.scope
          ? [activeCommand.scope]
          : searchKeys;

        results = results.filter((item) =>
          keysToSearch.some((key) => {
            const val = item[key];
            if (Array.isArray(val)) {
              return (val as string[]).some((v) =>
                v.toLowerCase().includes(searchPart)
              );
            }
            return String(val).toLowerCase().includes(searchPart);
          })
        );
      }
      return results;
    }

    return data.filter((item) =>
      searchKeys.some((key) => {
        const val = item[key];
        if (Array.isArray(val)) {
          return (val as string[]).some((v) =>
            v.toLowerCase().includes(lowerQuery)
          );
        }
        return String(val).toLowerCase().includes(lowerQuery);
      })
    );
  }, [query, data, searchKeys, normalizedCommands]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab" && suggestionDetails) {
      e.preventDefault();
      const isTriggerOnly = normalizedCommands.some(
        (c) => c.trigger === suggestionDetails.text
      );
      setQuery(suggestionDetails.text + (isTriggerOnly ? " " : ""));
    }
  };

  return {
    query,
    setQuery,
    filteredData,
    ghostText,
    isSuggestionAvailable: !!suggestionDetails,
    inputProps: {
      value: query,
      onChange: handleChange,
      onKeyDown: handleKeyDown,
    },
  };
}
