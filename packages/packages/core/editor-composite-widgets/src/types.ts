import { type ControlItem, type V1ElementData } from '@elementor/editor-elements';
import { type PropsSchema } from '@elementor/editor-props';
import { type StyleDefinition, type StyleDefinitionVariant } from '@elementor/editor-styles';

export type CompositeWidgetTemplateNode = Omit< V1ElementData, 'id' | 'elements' | 'widget' > & {
	// New widgets start without this part, and its removable field adds it back.
	removed?: boolean;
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

export type CompositeWidgetSlotField = {
	label: string;
	target: CompositeWidgetPartReference & { prop?: never };
	removable?: boolean | CompositeWidgetPartReference;
};

export type CompositeWidgetPartField = CompositeWidgetField | CompositeWidgetSlotField;

export type CompositeWidgetSettingTarget = {
	setting: string;
};

export type CompositeWidgetSettingField = {
	label: string;
	target: CompositeWidgetSettingTarget;
	removable?: CompositeWidgetPartReference;
};

export type CompositeWidgetSectionField = CompositeWidgetPartField | CompositeWidgetSettingField;

export type CompositeWidgetFieldGroup = {
	label: string;
	removable?: CompositeWidgetPartReference;
	fields: CompositeWidgetSectionField[];
};

export type CompositeWidgetGeneralSection = {
	section: string;
	fields: Array< CompositeWidgetSectionField | CompositeWidgetFieldGroup >;
};

export type CompositeWidgetRepeater = {
	repeater: string;
	label: string;
	item: string;
	container: string;
	item_fields: CompositeWidgetPartField[];
	list_fields?: CompositeWidgetField[];
	prototype: CompositeWidgetTemplateNode;
	min?: number;
	max?: number;
};

export type CompositeWidgetGeneralEntry = CompositeWidgetGeneralSection | CompositeWidgetRepeater;

export type CompositeWidgetInteractionsTarget = CompositeWidgetPartReference;

export type CompositeWidgetInteractionsField = {
	label: string;
	target: CompositeWidgetInteractionsTarget;
};

export type CompositeWidgetInteractionsSection = {
	section: string;
	fields: CompositeWidgetInteractionsField[];
};

export type CompositeWidgetInteractions = {
	sections?: CompositeWidgetInteractionsSection[];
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

export type CompositeWidgetStyleField = CompositeWidgetPreset | CompositeWidgetQuickEdit;

export type CompositeWidgetStyleSection = {
	section: string;
	fields: CompositeWidgetStyleField[];
};

export type CompositeWidgetStyle = {
	defaults?: CompositeWidgetPartStyles;
	sections?: CompositeWidgetStyleSection[];
};

export type CompositeWidgetSource = 'code' | 'site';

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

export type CompositeWidgetSettings = {
	schema: PropsSchema;
	controls: ControlItem[];
};

export type CompositeWidgetEvent = {
	name: string;
	part: string;
	label: string;
};

export type CompositeWidgetInitialState = {
	part: string;
	state: string;
	setting: string;
};

export type CompositeWidgetEmptyState = {
	part: string;
	prop: string;
};

export type CompositeWidgetDefinition = {
	id: string;
	version: number;
	source: CompositeWidgetSource;
	title: string;
	icon?: string;
	category?: string;
	keywords?: string[];
	template: CompositeWidgetTemplateNode;
	general?: CompositeWidgetGeneralEntry[];
	interactions?: CompositeWidgetInteractions;
	style?: CompositeWidgetStyle;
	settings?: CompositeWidgetSettings;
	initial_states?: CompositeWidgetInitialState[];
	empty_states?: CompositeWidgetEmptyState[];
	events?: CompositeWidgetEvent[];
	widget_styles?: CompositeWidgetStyles;
	archived?: boolean;
	insertable?: boolean;
	parts_editable?: boolean;
	has_frontend_handlers?: boolean;
	stage: 'in_progress' | 'published';
};

export type CompositeWidgetDefinitions = Record< string, CompositeWidgetDefinition >;
