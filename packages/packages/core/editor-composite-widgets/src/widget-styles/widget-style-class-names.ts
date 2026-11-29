const CLASS_PREFIX = 'e-w-';
const WIDGET_ID_SEPARATOR = '/';
const SLUG_SEPARATOR = '_';
const PART_SEPARATOR = '__';
const MODIFIER_SEPARATOR = '--';

type PresetOptionClassNameArgs = {
	widgetId: string;
	part: string;
	presetId: string;
	optionId: string;
};

export function getPartClassName( widgetId: string, part: string ): string {
	return `${ CLASS_PREFIX }${ toSlug( widgetId ) }${ PART_SEPARATOR }${ part }`;
}

export function getPresetOptionClassName( { widgetId, part, presetId, optionId }: PresetOptionClassNameArgs ): string {
	return [ getPartClassName( widgetId, part ), presetId, optionId ].join( MODIFIER_SEPARATOR );
}

function toSlug( widgetId: string ): string {
	return widgetId.replace( WIDGET_ID_SEPARATOR, SLUG_SEPARATOR );
}
