import { parseEnv } from '@elementor/env';

type SiteNavigationEnv = {
	can_access_site_content_panel: boolean;
};

export const { env } = parseEnv< SiteNavigationEnv >(
	'@elementor/editor-site-navigation',
	( envData ) => envData as SiteNavigationEnv
);
