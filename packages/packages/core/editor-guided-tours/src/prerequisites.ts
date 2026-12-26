/**
 * A tour can only click, so the thing it explains has to exist before it starts. These checks look at the editor
 * state for the features whose tours most often arrive empty and tell the AI which tool creates the missing piece.
 */

type Prerequisite = {
	id: string;
	/** Words in the tour text that mean the feature is the subject. */
	keywords: RegExp;
	exists: () => boolean | null;
	instruction: string;
};

type EditorWindow = Window & {
	elementorV2?: {
		store?: { __getState?: () => Record< string, unknown > };
		editorVariables?: { service?: { variables?: () => Record< string, unknown > } };
	};
};

const getStoreState = (): Record< string, unknown > | null => {
	try {
		return ( window as EditorWindow ).elementorV2?.store?.__getState?.() ?? null;
	} catch {
		return null;
	}
};

const hasGlobalClasses = (): boolean | null => {
	const state = getStoreState();
	const slice = state?.globalClasses as { data?: { items?: Record< string, unknown > } } | undefined;

	if ( ! slice?.data ) {
		return null;
	}

	return Object.keys( slice.data.items ?? {} ).length > 0;
};

const hasVariables = (): boolean | null => {
	try {
		const variables = ( window as EditorWindow ).elementorV2?.editorVariables?.service?.variables?.();

		if ( ! variables ) {
			return null;
		}

		return Object.values( variables ).some( ( variable ) => ! ( variable as { deleted?: boolean } ).deleted );
	} catch {
		return null;
	}
};

const hasComponents = (): boolean | null => {
	const state = getStoreState();
	const slice = state?.components as { data?: unknown[] } | undefined;

	if ( ! Array.isArray( slice?.data ) ) {
		return null;
	}

	return slice.data.length > 0;
};

export const PREREQUISITES: Prerequisite[] = [
	{
		id: 'global-class',
		keywords: /\bglobal class(es)?\b|\bclasses?\b/i,
		exists: hasGlobalClasses,
		instruction:
			'No global class exists yet. Create one with the classes tool (manage-classes), apply it to the element the tour inserts (apply-global-class), tell the user, then start the tour so the Classes field shows a real class.',
	},
	{
		id: 'variable',
		keywords: /\b(global )?variables?\b/i,
		exists: hasVariables,
		instruction:
			'No global variable exists yet. Create one with the variables tool (manage-global-variable), tell the user, then start the tour so the variable picker and the Variables manager have something to show.',
	},
	{
		id: 'component',
		keywords: /\bcomponents?\b/i,
		exists: hasComponents,
		instruction:
			'No component exists yet. Create one with the components tool (manage-component) from a container with an element inside, tell the user, then start the tour so the Components panel lists a real component. Still let the user create one by hand in the tour: a step with rightClickBeforeNext on the container in the Structure panel, then a step on "Create component" in the menu that opens.',
	},
];

/**
 * Prerequisites the tour text mentions that are missing from the editor right now.
 * @param text Title, intro and step texts joined.
 */
export const findMissingPrerequisites = ( text: string ): string[] => {
	return PREREQUISITES.filter( ( check ) => check.keywords.test( text ) && false === check.exists() ).map(
		( check ) => check.instruction
	);
};
