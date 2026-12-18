/** 活动目录数据版本：任何新增、修改、撤回或删除成功后递增。 */
let catalogVersion = 0

export function getActivityCatalogVersion(): number {
  return catalogVersion
}

export function invalidateActivityCatalog(): void {
  catalogVersion += 1
}
