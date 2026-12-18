export type Audit = {
	id: string;
	title: string;
	description: string;
	fixHint: string;
	categories: AuditCategory[];
	severity: AuditSeverity;
	weight: number;
	evaluate: ( ctx: AuditContext ) => AuditResult | Promise< AuditResult >;
};

export type AuditCategory = 'best-practices' | 'seo' | 'accessibility' | 'performance' | 'compliance';

export type AuditSeverity = 'error' | 'warning' | 'info';

export type AuditMeta = Omit< Audit, 'evaluate' >;

export type AuditRun = {
	audit: AuditMeta;
	result: AuditResult;
};

export type AuditFailMetadata = {
	missingAltImageCount?: number;
	oversizedImageCount?: number;
	inefficientImageFormatCount?: number;
};

export type AuditResult =
	| { status: 'pass' }
	| { status: 'fail'; violations: AuditViolation[]; metadata?: AuditFailMetadata }
	| { status: 'skipped'; reason: string };

export type AuditViolation = {
	auditId: string;
	elementId?: string;
	targetHint?: 'page-settings' | 'site-settings' | 'site-identity-settings' | 'element-settings';
	externalUrl?: string;
	label: string;
	detail?: string;
	angieFix?: boolean;
	/** What the user sees in the chat input. */
	angiePrompt?: string;
	/** Hidden agent instructions, sent with the prompt through the SDK. */
	angieInstructions?: string;
	ctaLabel?: string;
	secondaryCtaLabel?: string;
	secondaryCtaUrl?: string;
	appInstalled?: boolean;
};

export type PageContextResponse = {
	post_title: string | null;
	post_excerpt: string | null;
	featured_image_id: number | null;
	/** Keyed by the composite `buildImageSizeKey` result (`"{attachmentId}:{size}"`), since one attachment can resolve to different files at different sizes. */
	image_sizes: Record<
		string,
		{
			width: number;
			height: number;
			filesize_bytes: number;
			mime: string;
			src: string;
			alt: string;
		}
	>;
	kit_id: number;
	kit_is_default_unchanged: boolean;
	is_noindex: boolean;
	reading_settings_url: string;
	privacy_policy_url: string | null;
	privacy_settings_url: string;
	ally_plugin_active: boolean;
	ally_plugin_url: string;
	ally_accessibility_statement_created: boolean;
	ally_accessibility_statement_url: string;
	ally_widget_settings_url: string;
	ally_scan_url: string;
	cookiez_plugin_active: boolean;
	cookiez_plugin_url: string;
	cookiez_plugin_installed: boolean;
	cookiez_plugin_action_url: string;
	cookiez_scan_url: string;
	cookiez_consent_mode_settings_url: string;
	image_optimization_plugin_active: boolean;
	image_optimization_plugin_url: string;
	image_optimization_settings_url: string;
	frontend_url: string | null;
	site_identity: {
		site_name_set: boolean;
		site_description_set: boolean;
		site_logo_set: boolean;
		site_favicon_set: boolean;
	};
};

export type ElementSnapshotNode = {
	id: string;
	elType: string;
	widgetType?: string;
	settings: Record< string, unknown >;
	elements: ElementSnapshotNode[];
};

export type ElementsModelSnapshot = {
	documentId: number;
	tree: ElementSnapshotNode[];
};

export type KitSnapshot = {
	id: number;
	globals: {
		colors: Array< { id: string; value: string; title: string } >;
		fonts: Array< { id: string; value: string; title: string } >;
	};
};

export type AuditContext = {
	documentId: number;
	elements: ElementsModelSnapshot;
	pageContext: PageContextResponse;
	kit: KitSnapshot;
	renderedHtml: string | null;
};

export type PageAuditReport = {
	documentId: number;
	runAt: number;
	overall: number;
	categories: Record< AuditCategory, { score: number; failed: number; total: number } >;
	auditResults: AuditRun[];
};
