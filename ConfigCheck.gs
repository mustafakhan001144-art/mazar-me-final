
function checkMazar47Configuration() {
  requireOwner_(config_());
  const p = PropertiesService.getScriptProperties();
  const keys = [
    'MZ_OWNER',
    'MZ_CONFIG_OWNER',
    'MZ_ADMIN',
    'MZ_CONFIG_ADMIN',
    'MZ_MODE',
    'MZ_CONFIG_MODE',
    'MZ_SCHEMA'
  ];

  const result = {};
  keys.forEach(key => {
    result[key] = p.getProperty(key) || '(missing)';
  });

  result.ownerMatches =
    result.MZ_OWNER === result.MZ_CONFIG_OWNER;

  result.modeMatches =
    result.MZ_MODE === result.MZ_CONFIG_MODE;

  console.log(JSON.stringify(result, null, 2));
}
