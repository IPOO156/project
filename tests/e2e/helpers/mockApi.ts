import type { Page } from '@playwright/test'

/**
 * 接口 mock 工具（让 E2E 不依赖后端与 natapp 隧道）。
 *
 * 约定：后端统一响应 `{ code: 0, message: 'ok', data }`，request.ts 拦截器只解包 data。
 * 未显式声明的路径统一返回空对象，避免页面因某个次要接口 404 而整体失败；
 * 需要断言的接口在下方 switch 中给出稳定数据。
 */

const STUDENT_USER = {
  userId: 1,
  userNo: '202401002',
  name: '测试学生',
  email: 'student@example.com',
  gender: 1,
  genderLabel: '男',
  schoolId: 1,
  schoolName: '测试大学',
  roles: ['student'],
  roleNames: ['学生'],
  avatar: null,
}

/** 用于断言「提交记录 / 申报看板能看到数据」的固定记录 */
export const MOCK_ACTIVITY = {
  id: 9001,
  title: 'E2E 模拟竞赛申报',
  archive_type: 'competition',
  archive_type_label: '学科竞赛',
  status: 1,
  submit_time: '2026-10-20 10:00:00',
  semester_name: '2026-2027-1',
  can_withdraw: true,
  can_edit: true,
  can_delete: true,
}

const EMPTY_PROFILE = {
  academicInfo: {
    userId: 1,
    name: '测试学生',
    studentNo: '202401002',
    grade: '2024级',
    major: '计算机科学与技术',
    degreeType: 'bachelor',
    degreeTypeLabel: '本科',
    className: '计算机2201班',
    collegeName: '计算机学院',
    gender: 1,
    genderLabel: '男',
    politicalStatus: 'masses',
    politicalStatusLabel: '群众',
    studentStatus: 'enrolled',
    studentStatusLabel: '在读',
    birthDate: '2004-01-01',
  },
  contactInfo: {},
  selfEvaluation: {},
  dimensionProfile: [],
  interests: [],
  semesterGrades: [],
  personalAwards: [],
}

/** 本地汇总降级场景：真实接口（档案/成绩/成果/时间轴/动态）返回的数据 */
const MOCK_LOCAL_PROFILE = {
  ...EMPTY_PROFILE,
  academicInfo: {
    ...EMPTY_PROFILE.academicInfo,
    name: '伏明月',
    grade: '2024级',
    className: '计算机25205',
    collegeName: '计算机与软件学院',
  },
  totalVolunteerHours: 48,
  overallGpa: 3.95,
  overallAverageScore: 89.5,
  selfEvaluation: '保持好奇，持续向前。',
  semesterGrades: [
    {
      semesterId: 1,
      semester: '2025-2026-2',
      semesterName: '2025-2026-2',
      courseCount: 3,
      totalCredit: 12,
      gpa: 3.9,
      averageScore: 89,
      rankInClass: 3,
      rankInMajor: 8,
      courses: [
        {
          courseCode: 'CS101',
          courseName: '数据结构',
          courseType: '必修',
          credit: 4,
          gpa: 4,
          score: 92,
        },
        {
          courseCode: 'CS102',
          courseName: '操作系统',
          courseType: '必修',
          credit: 4,
          gpa: 3.8,
          score: 88,
        },
        {
          courseCode: 'CS103',
          courseName: '数据库原理',
          courseType: '必修',
          credit: 4,
          gpa: 3.9,
          score: 87,
        },
      ],
    },
    {
      semesterId: 2,
      semester: '2026-2027-1',
      semesterName: '2026-2027-1',
      courseCount: 3,
      totalCredit: 10,
      gpa: 4,
      averageScore: 90,
      rankInClass: 2,
      rankInMajor: 5,
      courses: [
        {
          courseCode: 'CS201',
          courseName: '软件工程',
          courseType: '必修',
          credit: 4,
          gpa: 4,
          score: 93,
        },
        {
          courseCode: 'CS202',
          courseName: '计算机网络',
          courseType: '必修',
          credit: 3,
          gpa: 4,
          score: 91,
        },
        {
          courseCode: 'CS203',
          courseName: '算法设计',
          courseType: '选修',
          credit: 3,
          gpa: 4,
          score: 90,
        },
      ],
    },
    {
      semesterId: 3,
      semester: '2024-2025-1',
      semesterName: '2024-2025-1',
      courseCount: 1,
      totalCredit: 2,
      gpa: 3.5,
      averageScore: 85,
      rankInClass: 10,
      rankInMajor: 30,
      courses: [
        {
          courseCode: 'GEN101',
          courseName: '大学英语',
          courseType: '必修',
          credit: 2,
          gpa: 3.5,
          score: 85,
        },
      ],
    },
  ],
}

const MOCK_LOCAL_ACTIVITIES = [
  {
    id: 101,
    type: 'award',
    title: '全国大学生数学建模竞赛（省级一等奖）',
    content: '获奖等级：一等奖',
    status: 2,
    archive_type: 'competition',
    archive_type_label: '学科竞赛',
    submit_time: '2026-08-14 10:00:00',
    semester_name: '2025-2026-2',
  },
  {
    id: 201,
    type: 'archive',
    title: '蓝桥杯全国软件和信息技术专业人才大赛（省级二等奖）',
    content: '获奖等级：二等奖',
    status: 2,
    archive_type: 'academic_competition',
    archive_type_label: '学科竞赛',
    submit_time: '2026-05-20 10:00:00',
    semester_name: '2025-2026-2',
  },
  {
    id: 202,
    type: 'archive',
    title: '社区志愿服务：陪伴老人读书',
    content: '参与社区志愿服务',
    status: 2,
    archive_type: 'social_practice',
    archive_type_label: '社会实践',
    submit_time: '2026-06-12 09:00:00',
    semester_name: '2025-2026-2',
  },
  {
    id: 203,
    type: 'archive',
    title: '暑期前端开发实习',
    content: '在企业完成前端开发实习',
    status: 2,
    archive_type: 'internship',
    archive_type_label: '实习经历',
    submit_time: '2026-07-01 09:00:00',
    semester_name: '2025-2026-2',
  },
  {
    id: 204,
    type: 'archive',
    title: '担任学生会宣传部部长',
    content: '组织校园文化活动',
    status: 2,
    archive_type: 'organization',
    archive_type_label: '组织履历',
    submit_time: '2026-04-10 09:00:00',
    semester_name: '2025-2026-2',
  },
  {
    id: 205,
    type: 'archive',
    title: '待审核科研项目',
    content: '尚未通过审核',
    status: 1,
    archive_type: 'academic_research',
    archive_type_label: '学术研究',
    submit_time: '2026-09-01 09:00:00',
    semester_name: '2026-2027-1',
  },
  {
    id: 102,
    type: 'award',
    title: '2025 年校级奖学金',
    content: '2025 年获得',
    status: 2,
    archive_type: 'scholarship',
    archive_type_label: '奖学金',
    submit_time: '2025-11-01 09:00:00',
    semester_name: '2025-2026-1',
  },
]

const MOCK_LOCAL_ACHIEVEMENTS = {
  list: [
    {
      id: 'a1',
      title: '全国大学生数学建模竞赛（省级一等奖）',
      category: 'contest',
      categoryLabel: '竞赛',
      level: '省级一等奖',
      issuer: '中国工业与应用数学学会',
      eventAt: '2026-08-14',
      thumbnailUrl: null,
      fileCount: 1,
      updatedAt: '2026-08-15T10:00:00+08:00',
    },
    {
      id: 'a2',
      title: '校级三好学生',
      category: 'honor',
      categoryLabel: '荣誉',
      level: '校级',
      issuer: '成都东软学院',
      eventAt: '2026-11-20',
      thumbnailUrl: null,
      fileCount: 1,
      updatedAt: '2026-11-21T10:00:00+08:00',
    },
    {
      id: 'a3',
      title: '软件著作权：档案管理系统',
      category: 'research',
      categoryLabel: '科研',
      level: null,
      issuer: '国家版权局',
      eventAt: '2026-10-12',
      thumbnailUrl: null,
      fileCount: 1,
      updatedAt: '2026-10-13T10:00:00+08:00',
    },
  ],
  counts: { all: 3, honor: 1, contest: 1, practice: 0, research: 1, completion: 0, other: 0 },
  pagination: { page: 1, per_page: 100, total: 3, total_pages: 1 },
}

const MOCK_LOCAL_TIMELINE = {
  summary: { experiences: 3, skills: 2, averageGrowth: '12', potential: '稳中有进' },
  timeline: [
    {
      id: 1,
      eventAt: '2026-03-12',
      eventName: '加入学院志愿服务队',
      content: '参与公益志愿服务',
      eventType: 3,
      eventTypeLabel: '实践',
      semesterName: '2025-2026-2',
      tags: ['志愿服务'],
      status: 1,
      statusLabel: '已通过',
    },
    {
      id: 2,
      eventAt: '2026-09-15',
      eventName: '通过英语六级考试',
      content: 'CET-6 580 分',
      eventType: 6,
      eventTypeLabel: '能力提升',
      semesterName: '2026-2027-1',
      tags: ['英语'],
      status: 1,
      statusLabel: '已通过',
    },
    {
      id: 3,
      eventAt: '2025-12-20',
      eventName: '2025 年成长记录',
      content: '上一年度记录',
      eventType: 1,
      eventTypeLabel: '奖项',
      semesterName: '2025-2026-1',
      tags: [],
      status: 1,
      statusLabel: '已通过',
    },
  ],
}

const MOCK_LOCAL_DASHBOARD = {
  studentName: '伏明月',
  studentNo: '202401002',
  major: '计算机科学与技术',
  className: '计算机25205',
  grade: '2024级',
  currentGpa: 3.95,
  totalCredits: 22,
  rankInClass: 2,
  rankInMajor: 5,
}

/** 年度成长报告（文档 13.x）的 mock 内容：覆盖概览、五篇章、课程、时间线与 Markdown 正文 */
export const MOCK_ANNUAL_REPORT = {
  year: 2026,
  reportTitle: '2026 年度成长总结报告',
  headline: '2026：逐梦前行',
  student: {
    name: '伏明月',
    userNo: '202401002',
    school: '成都东软学院',
    college: '计算机与软件学院',
    major: '计算机科学与技术',
    className: '计算机25205',
    grade: '2024',
    degreeType: '本科',
  },
  overview: {
    totalRecords: 16,
    honorCount: 5,
    activityCount: 2,
    volunteerCount: 2,
    practiceCount: 2,
    studyCount: 5,
    volunteerHours: 48,
    activeMonths: 9,
    totalCourses: 8,
    totalCredits: 22,
    averageScore: 89.5,
    weightedGpa: 3.95,
    rankInClass: 3,
    rankInMajor: 8,
    firstRecordDate: '2026-03-12',
    lastRecordDate: '2026-12-01',
    topCategory: 'honor',
    topCategoryName: '荣誉',
  },
  sections: [
    {
      code: 'honor',
      name: '荣誉',
      englishName: 'HONOR',
      tagline: '每一份肯定，都是成长的注脚',
      count: 5,
      summary:
        '今年你拿下了 5 项荣誉，像「全国大学生数学建模竞赛（省级一等奖）」「国家励志奖学金」。每一份肯定，都是你亲手挣来的。',
      items: [
        {
          id: 'award_star-102',
          sourceType: 'award_star',
          sourceId: 102,
          category: 'honor',
          typeLabel: '学科竞赛',
          title: '全国大学生数学建模竞赛（省级一等奖）',
          subtitle: '中国工业与应用数学学会',
          date: '2026-08-14',
          dateLabel: '2026.08.14',
          period: null,
          description: '获奖等级：一等奖；个人角色：负责人',
          metric: '省级一等奖',
          volunteerHours: null,
          tags: ['学科竞赛', '省级一等奖'],
          highlight: true,
          role: '负责人',
          organization: '中国工业与应用数学学会',
          location: null,
        },
        {
          id: 'archive-201',
          sourceType: 'academic_competition',
          sourceId: 201,
          category: 'honor',
          typeLabel: '学科竞赛',
          title: '蓝桥杯全国软件和信息技术专业人才大赛（省级二等奖）',
          subtitle: '工业和信息化部人才交流中心',
          date: '2026-05-20',
          dateLabel: '2026.05.20',
          period: null,
          description: '获奖等级：二等奖',
          metric: '省级二等奖',
          volunteerHours: null,
          tags: ['学科竞赛'],
          highlight: false,
          role: '成员',
          organization: '工业和信息化部人才交流中心',
          location: null,
        },
        {
          id: 'archive-202',
          sourceType: 'scholarship',
          sourceId: 202,
          category: 'honor',
          typeLabel: '奖学金',
          title: '国家励志奖学金',
          subtitle: '成都东软学院',
          date: '2026-10-18',
          dateLabel: '2026.10.18',
          period: null,
          description: '2025-2026 学年',
          metric: '国家级',
          volunteerHours: null,
          tags: ['奖学金'],
          highlight: true,
          role: null,
          organization: '成都东软学院',
          location: null,
        },
        {
          id: 'archive-203',
          sourceType: 'certificate',
          sourceId: 203,
          category: 'honor',
          typeLabel: '荣誉证书',
          title: '校级三好学生',
          subtitle: '成都东软学院',
          date: '2026-06-15',
          dateLabel: '2026.06.15',
          period: null,
          description: null,
          metric: '校级',
          volunteerHours: null,
          tags: ['荣誉称号'],
          highlight: false,
          role: null,
          organization: '成都东软学院',
          location: null,
        },
        {
          id: 'archive-204',
          sourceType: 'academic_competition',
          sourceId: 204,
          category: 'honor',
          typeLabel: '学科竞赛',
          title: '全国大学生英语竞赛三等奖',
          subtitle: '高等学校大学外语教学研究会',
          date: '2026-04-22',
          dateLabel: '2026.04.22',
          period: null,
          description: null,
          metric: '校级三等奖',
          volunteerHours: null,
          tags: ['学科竞赛'],
          highlight: false,
          role: null,
          organization: '高等学校大学外语教学研究会',
          location: null,
        },
      ],
    },
    {
      code: 'activity',
      name: '活动',
      englishName: 'ACTIVITY',
      tagline: '在集体中找到自己的位置',
      count: 2,
      summary: '担任班级学习委员，参与组织多项班级活动。',
      items: [
        {
          id: 'archive-301',
          sourceType: 'organization',
          sourceId: 301,
          category: 'activity',
          typeLabel: '组织履历',
          title: '计算机25205班 学习委员',
          subtitle: '计算机与软件学院',
          date: '2026-03-01',
          dateLabel: '2026.03.01',
          period: '2026.03 - 2026.12',
          description: '负责班级学风建设与学习资料整理',
          metric: '班级干部',
          volunteerHours: null,
          tags: ['学生工作'],
          highlight: true,
          role: '学习委员',
          organization: '计算机25205班',
          location: null,
        },
        {
          id: 'archive-302',
          sourceType: 'organization',
          sourceId: 302,
          category: 'activity',
          typeLabel: '组织履历',
          title: '校计算机协会 技术部成员',
          subtitle: '校团委',
          date: '2026-09-10',
          dateLabel: '2026.09.10',
          period: null,
          description: null,
          metric: '社团成员',
          volunteerHours: null,
          tags: ['社团'],
          highlight: false,
          role: '成员',
          organization: '校计算机协会',
          location: null,
        },
      ],
    },
    {
      code: 'volunteer',
      name: '志愿服务',
      englishName: 'VOLUNTEER',
      tagline: '把时间交给值得的事',
      count: 2,
      summary: '全年累计志愿服务 48 小时。',
      items: [
        {
          id: 'archive-401',
          sourceType: 'social_practice',
          sourceId: 401,
          category: 'volunteer',
          typeLabel: '社会实践',
          title: '暑期“三下乡”乡村振兴社会实践',
          subtitle: '校团委',
          date: '2026-07-12',
          dateLabel: '2026.07.12',
          period: '2026.07.08 - 2026.07.18',
          description: '参与乡村数字素养培训与调研',
          metric: '48 小时',
          volunteerHours: 48,
          tags: ['志愿服务', '三下乡'],
          highlight: true,
          role: '队员',
          organization: '校团委',
          location: '四川·绵阳',
        },
        {
          id: 'archive-402',
          sourceType: 'social_practice',
          sourceId: 402,
          category: 'volunteer',
          typeLabel: '志愿服务',
          title: '校园迎新志愿服务',
          subtitle: '学生工作处',
          date: '2026-09-01',
          dateLabel: '2026.09.01',
          period: null,
          description: null,
          metric: '8 小时',
          volunteerHours: 8,
          tags: ['志愿服务'],
          highlight: false,
          role: '志愿者',
          organization: '学生工作处',
          location: null,
        },
      ],
    },
    {
      code: 'practice',
      name: '实践',
      englishName: 'PRACTICE',
      tagline: '把课堂搬到真实场景',
      count: 2,
      summary: '完成企业实习与创新创业项目实践各一项。',
      items: [
        {
          id: 'archive-501',
          sourceType: 'internship',
          sourceId: 501,
          category: 'practice',
          typeLabel: '实习经历',
          title: '前端开发实习生',
          subtitle: '成都某科技有限公司',
          date: '2026-07-01',
          dateLabel: '2026.07.01',
          period: '2026.07.01 - 2026.08.31',
          description: '参与企业级管理后台前端开发与组件维护',
          metric: '2 个月',
          volunteerHours: null,
          tags: ['实习'],
          highlight: true,
          role: '实习生',
          organization: '成都某科技有限公司',
          location: '成都',
        },
        {
          id: 'archive-502',
          sourceType: 'innovation_entrepreneurship',
          sourceId: 502,
          category: 'practice',
          typeLabel: '创新创业',
          title: '校园二手书流转平台',
          subtitle: '大学生创新创业训练计划',
          date: '2026-05-06',
          dateLabel: '2026.05.06',
          period: null,
          description: null,
          metric: '校级立项',
          volunteerHours: null,
          tags: ['大创'],
          highlight: false,
          role: '负责人',
          organization: '成都东软学院',
          location: null,
        },
      ],
    },
    {
      code: 'study',
      name: '学习',
      englishName: 'STUDY',
      tagline: '在日复一日里积累厚度',
      count: 5,
      summary: '修读 8 门课程，加权绩点 3.95，专业排名第 8。',
      items: [
        {
          id: 'archive-601',
          sourceType: 'training',
          sourceId: 601,
          category: 'study',
          typeLabel: '实训项目',
          title: '面向校园场景的学习行为分析研究',
          subtitle: '计算机与软件学院',
          date: '2026-06-30',
          dateLabel: '2026.06.30',
          period: null,
          description: '课程实训项目，负责数据清洗与可视化',
          metric: '94 分',
          volunteerHours: null,
          tags: ['实训'],
          highlight: true,
          role: '负责人',
          organization: '计算机与软件学院',
          location: null,
        },
      ],
    },
  ],
  learning: {
    totalCourses: 8,
    totalCredits: 22,
    averageScore: 89.5,
    weightedGpa: 3.95,
    rankInClass: 3,
    rankInMajor: 8,
    latestSemester: '2025-2026-2',
    courses: [
      {
        courseName: '数据结构与算法',
        courseCode: 'CS2001',
        courseType: '专业必修',
        credit: 4,
        score: 92,
        gpa: 4.0,
        semesterName: '2025-2026-1',
        date: '2026-01-15',
      },
      {
        courseName: '面向校园场景的学习行为分析研究',
        courseCode: 'CS3001',
        courseType: '专业必修',
        credit: 3,
        score: 94,
        gpa: 4.0,
        semesterName: '2025-2026-2',
        date: '2026-06-30',
      },
      {
        courseName: '计算机网络',
        courseCode: 'CS2002',
        courseType: '专业必修',
        credit: 3,
        score: 88,
        gpa: 3.7,
        semesterName: '2025-2026-1',
        date: '2026-01-18',
      },
      {
        courseName: '操作系统',
        courseCode: 'CS2003',
        courseType: '专业必修',
        credit: 3,
        score: 86,
        gpa: 3.6,
        semesterName: '2025-2026-2',
        date: '2026-06-28',
      },
      {
        courseName: '数据库原理',
        courseCode: 'CS2004',
        courseType: '专业必修',
        credit: 3,
        score: 90,
        gpa: 3.9,
        semesterName: '2025-2026-1',
        date: '2026-01-20',
      },
      {
        courseName: 'Web前端开发',
        courseCode: 'CS2005',
        courseType: '专业选修',
        credit: 2,
        score: 95,
        gpa: 4.2,
        semesterName: '2025-2026-2',
        date: '2026-06-25',
      },
      {
        courseName: '软件工程导论',
        courseCode: 'CS2006',
        courseType: '专业必修',
        credit: 2,
        score: 87,
        gpa: 3.7,
        semesterName: '2025-2026-1',
        date: '2026-01-12',
      },
      {
        courseName: '大学英语 IV',
        courseCode: 'EN1004',
        courseType: '公共必修',
        credit: 2,
        score: 84,
        gpa: 3.4,
        semesterName: '2025-2026-2',
        date: '2026-06-20',
      },
    ],
    semesters: [
      {
        semesterName: '2025-2026-1',
        startDate: '2025-09-01',
        endDate: '2026-01-23',
        courseCount: 4,
        totalCredit: 12,
        weightedGpa: 3.86,
        averageScore: 88.2,
        rankInClass: 4,
        rankInMajor: 11,
      },
      {
        semesterName: '2025-2026-2',
        startDate: '2026-02-24',
        endDate: '2026-07-10',
        courseCount: 4,
        totalCredit: 10,
        weightedGpa: 4.02,
        averageScore: 90.8,
        rankInClass: 2,
        rankInMajor: 6,
      },
    ],
  },
  timeline: Array.from({ length: 12 }, (_, index) => ({
    date: `2026-${String(12 - index).padStart(2, '0')}-12`,
    dateLabel: `2026.${String(12 - index).padStart(2, '0')}.12`,
    category: ['honor', 'activity', 'volunteer', 'practice', 'study'][index % 5],
    categoryName: ['荣誉', '活动', '志愿服务', '实践', '学习'][index % 5],
    title: `年度成长节点 ${index + 1}`,
    subtitle: index % 2 === 0 ? '成都东软学院' : null,
    metric: index % 3 === 0 ? '关键节点' : null,
    sourceType: 'archives',
  })),
  narrative: null,
  monthlyDistribution: [1, 2, 0, 1, 2, 3, 2, 1, 2, 1, 0, 1].map((count, index) => ({
    month: index + 1,
    label: `${index + 1}月`,
    count,
  })),
  categoryDistribution: [
    { code: 'honor', name: '荣誉', count: 5, percentage: 31.3 },
    { code: 'activity', name: '活动', count: 2, percentage: 12.5 },
    { code: 'volunteer', name: '志愿服务', count: 2, percentage: 12.5 },
    { code: 'practice', name: '实践', count: 2, percentage: 12.5 },
    { code: 'study', name: '学习', count: 5, percentage: 31.2 },
  ],
  dataQuality: {
    scanned: 18,
    valid: 16,
    filtered: 2,
    invalidStatus: 0,
    outOfYear: 1,
    invalidContent: 0,
    duplicates: 1,
    irrelevant: 0,
    notes: ['已排除 1 条非 2026 年度的记录', '已合并 1 条重复记录'],
  },
  markdown: [
    '# 把 2026 写成荣誉的注脚',
    '',
    '> 凡所经历，皆为序章。',
    '',
    '## 年度概览',
    '',
    '| 指标 | 数值 |',
    '| --- | --- |',
    '| 成长记录 | **16** |',
    '| 荣誉 | 5 |',
    '| 志愿服务 | 48 小时 |',
    '',
    '## 荣誉',
    '',
    '这一年，你在荣誉篇章留下 **5** 个高光时刻。',
    '',
    '- **全国大学生数学建模竞赛**：省级一等奖',
    '- **国家励志奖学金**：2025-2026 学年',
    '- 蓝桥杯省级二等奖',
    '',
    '### 学习',
    '',
    '修读 8 门课程，加权绩点 3.95，专业排名第 8。',
    '',
    '## 写在最后',
    '',
    '继续向前，把每一步都走成注脚。',
  ].join('\n'),
  generatedAt: '2026-12-23T10:35:42+08:00',
  dataVersion: '6e0f7acbeaa1',
  aiGenerated: true,
  aiModel: 'glm-4-flash',
}

const MOCK_ANNUAL_REPORT_SUMMARY = {
  year: MOCK_ANNUAL_REPORT.year,
  headline: MOCK_ANNUAL_REPORT.headline,
  totalRecords: MOCK_ANNUAL_REPORT.overview.totalRecords,
  honorCount: MOCK_ANNUAL_REPORT.overview.honorCount,
  activityCount: MOCK_ANNUAL_REPORT.overview.activityCount,
  volunteerCount: MOCK_ANNUAL_REPORT.overview.volunteerCount,
  practiceCount: MOCK_ANNUAL_REPORT.overview.practiceCount,
  studyCount: MOCK_ANNUAL_REPORT.overview.studyCount,
  aiGenerated: MOCK_ANNUAL_REPORT.aiGenerated,
  generatedAt: MOCK_ANNUAL_REPORT.generatedAt,
}

export interface MockApiOptions {
  /** 年度报告是否已生成（默认 false，用于覆盖空态 → 生成流程） */
  annualReportGenerated?: boolean
  /** 模拟后端第十三章接口尚未上线（全部 404），用于验证本地汇总降级 */
  annualReportUnavailable?: boolean
}

export async function mockApi(page: Page, options: MockApiOptions = {}): Promise<void> {
  let annualReportGenerated = options.annualReportGenerated ?? false
  const localReport = options.annualReportUnavailable ?? false
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, '')
    const method = request.method()

    const reply = (data: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 0, message: 'ok', data }),
      })
    const notFound = (message: string) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ code: 30001, message, data: null }),
      })

    // ── 认证 ──
    if (path === '/auth/captcha') return reply({ captchaKey: 'mock-key', captchaImage: '' })
    if (path === '/auth/login') {
      return reply({
        accessToken: 'mock-access-token',
        tokenType: 'Bearer',
        expiresIn: 7200,
        refreshToken: 'mock-refresh-token',
        user: STUDENT_USER,
      })
    }
    if (path === '/auth/me') {
      return reply({ ...STUDENT_USER, phone: null, permissions: [], scopes: [] })
    }

    // ── 学生端主链路数据 ──
    if (path === '/activities' && method === 'GET') {
      const list = localReport ? MOCK_LOCAL_ACTIVITIES : [MOCK_ACTIVITY]
      return reply({
        list,
        total: list.length,
        page: 1,
        per_page: 200,
        pagination: { page: 1, per_page: 200, total: list.length, total_pages: 1 },
      })
    }
    if (path === '/profile/info') return reply(localReport ? MOCK_LOCAL_PROFILE : EMPTY_PROFILE)
    // ── 年度成长报告（13.x）──
    if (localReport && path.startsWith('/profile/annual-reports')) {
      return notFound('接口不存在')
    }
    if (path === '/profile/annual-reports' && method === 'GET') {
      return reply(annualReportGenerated ? [MOCK_ANNUAL_REPORT_SUMMARY] : [])
    }
    if (path === '/profile/annual-reports' && method === 'POST') {
      annualReportGenerated = true
      return reply(MOCK_ANNUAL_REPORT)
    }
    if (/^\/profile\/annual-reports\/\d+$/.test(path) && method === 'GET') {
      if (!annualReportGenerated) {
        return notFound('该年度报告尚未生成')
      }
      return reply(MOCK_ANNUAL_REPORT)
    }
    if (path === '/profile/growth-timeline') {
      return reply(localReport ? MOCK_LOCAL_TIMELINE : { list: [], total: 0 })
    }
    if (path === '/achievements' && method === 'GET') {
      return reply(localReport ? MOCK_LOCAL_ACHIEVEMENTS : {})
    }
    if (path === '/archive/dimensions') return reply([])
    if (path === '/home/dashboard') return reply(localReport ? MOCK_LOCAL_DASHBOARD : {})
    if (path.startsWith('/messages') || path.startsWith('/notifications')) {
      return reply({ list: [], total: 0 })
    }
    // ── AI 年度寄语（9.x）──
    if (path === '/ai/conversations' && method === 'POST') {
      return reply({
        conversationId: 9001,
        title: '年度成长总结 · 2026 寄语',
        status: 1,
        createdAt: '2026-12-24 10:00:00',
      })
    }
    if (/^\/ai\/conversations\/\d+\/messages$/.test(path) && method === 'POST') {
      return reply({
        messageId: 9002,
        role: 'assistant',
        content: JSON.stringify({
          persona: '追光实干家',
          personaDesc:
            '今年你做了 16 件事，拿下 4 项荣誉，还把 48 小时分给了志愿服务。你把努力写进了每一份肯定里。',
          headline: '2026：逐梦前行',
          blessing:
            '2026 年你拿下 4 项荣誉，也把 48 小时留给了需要的人；愿 2027 年的你继续向光而行。',
        }),
        modelName: 'DeepSeek-V4',
        createdAt: '2026-12-24 10:00:01',
      })
    }

    // 其余接口统一成功空数据，保证页面可渲染
    return reply({})
  })
}
