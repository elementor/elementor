import { type V1ElementData } from '@elementor/editor-elements';
import { type StyleDefinition, type StyleDefinitionVariant } from '@elementor/editor-styles';

export type CompositeWidgetTemplateNode = Omit< V1ElementData, 'id' | 'elements' | 'widget' > & {
	elements?: CompositeWidgetTemplateNode[];
};

export type CompositeWidgetPartReference = {
	part: string;
};

export type CompositeWidgetFieldTarget = {
	part: string;
	prop: string;
};

export type CompositeWidgetField = {
	label: string;
	target: CompositeWidgetFieldTarget;
	removable?: boolean | CompositeWidgetPartReference;
};

export type CompositeWidgetFieldGroup = {
	label: string;
	removable?: CompositeWidgetPartReference;
	fields: CompositeWidgetField[];
};

export type CompositeWidgetGeneralSection = {
	section: string;
	fields: Array< CompositeWidgetField | CompositeWidgetFieldGroup >;
};

export type CompositeWidgetRepeater = {
	repeater: string;
	label: string;
	item: string;
	container: string;
	item_fields: CompositeWidgetField[];
	item_label?: CompositeWidgetFieldTarget;
	list_fields?: CompositeWidgetField[];
	prototype?: CompositeWidgetTemplateNode;
	min?: number;
	max?: number;
};

export type CompositeWidgetGeneralEntry = CompositeWidgetGeneralSection | CompositeWidgetRepeater;

export type CompositeWidgetInteractionsEntry = CompositeWidgetPartReference & {
	label: string;
};

export type CompositeWidgetQuickEdit = {
	label: string;
	style_prop: string;
	targets: string[];
};

export type CompositeWidgetPartStyle = {
	variants: StyleDefinitionVariant[];
};

export type CompositeWidgetPartStyles = Record< string, CompositeWidgetPartStyle >;

export type CompositeWidgetPresetOption = {
	id: string;
	label: string;
	styles: CompositeWidgetPartStyles;
};

export type CompositeWidgetPreset = {
	id: string;
	label: string;
	default: string;
	options: CompositeWidgetPresetOption[];
};

export type CompositeWidgetStyle = {
	defaults?: CompositeWidgetPartStyles;
	appearance?: CompositeWidgetPreset[];
	quick_edit?: CompositeWidgetQuickEdit[];
};

export type CompositeWidgetPresetValues = Record< string, string >;

type PartClassNames = Record< string, string >;

export type CompositeWidgetStyleClassMap = {
	defaults: PartClassNames;
	presets: Record< string, Record< string, PartClassNames > >;
};

export type CompositeWidgetStyles = {
	styles: StyleDefinition[];
	classes: CompositeWidgetStyleClassMap;
};

export type CompositeWidgetDefinition = {
	id: string;
	version: number;
	title: string;
	icon?: string;
	template: CompositeWidgetTemplateNode;
	general?: CompositeWidgetGeneralEntry[];
	interactions?: CompositeWidgetInteractionsEntry[];
	style?: CompositeWidgetStyle;
	widget_styles?: CompositeWidgetStyles;
	archived?: boolean;
};

export type CompositeWidgetDefinitions = Record< string, CompositeWidgetDefinition >;
